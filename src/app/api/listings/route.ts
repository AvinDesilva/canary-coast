import { NextRequest, NextResponse } from "next/server";
import { searchListings, normalizePropertyType, expandBbox } from "@/lib/rentcast";
import { canMakeRequest, recordRequest, getRemainingRequests } from "@/lib/rate-limit";
import { computeSafetyScore } from "@/lib/safety";
import { createServiceClient } from "@/lib/supabase/server";
import { snapBbox, clampToCounty } from "@/lib/bbox-utils";
import { LISTING_CACHE_TTL_HOURS } from "@/lib/constants";
import { MOCK_LISTINGS } from "@/lib/mock-data";
import type { BoundingBox } from "@/types/geo";
import type { FloodRiskLevel } from "@/types/safety";

export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const latMin = Number(params.get("lat_min"));
  const latMax = Number(params.get("lat_max"));
  const lngMin = Number(params.get("lng_min"));
  const lngMax = Number(params.get("lng_max"));

  if (!latMin || !latMax || !lngMin || !lngMax) {
    return NextResponse.json(
      { error: "Missing bbox params: lat_min, lat_max, lng_min, lng_max" },
      { status: 400 }
    );
  }

  if (latMin >= latMax || lngMin >= lngMax) {
    return NextResponse.json(
      { error: "Invalid bounding box: min must be less than max" },
      { status: 400 }
    );
  }

  const supabase = createServiceClient();

  // Demo mode: return mock listings
  if (!supabase) {
    const filtered = MOCK_LISTINGS.filter(
      (l) =>
        l.latitude >= latMin &&
        l.latitude <= latMax &&
        l.longitude >= lngMin &&
        l.longitude <= lngMax
    );
    return NextResponse.json(filtered);
  }

  // Snap bbox to 0.05-degree grid for better cache hit rates across users
  const snapped = snapBbox({ south: latMin, north: latMax, west: lngMin, east: lngMax });

  try {
    // Check listing cache first
    const { data: cached } = await supabase.rpc("get_listings_in_bbox", {
      lat_min: snapped.south,
      lng_min: snapped.west,
      lat_max: snapped.north,
      lng_max: snapped.east,
    });

    if (cached && cached.length > 0) {
      return NextResponse.json(cached, {
        headers: { "X-Rentcast-Remaining": (await getRemainingRequests(supabase)).toString() },
      });
    }

    // Check area cache — has this bbox already been searched (even if it returned zero results)?
    const { data: areaCached } = await supabase.rpc("is_area_cached", {
      lat_min: snapped.south,
      lng_min: snapped.west,
      lat_max: snapped.north,
      lng_max: snapped.east,
    });

    if (areaCached) {
      return NextResponse.json([], {
        headers: {
          "X-Cache-Hit": "true",
          "X-Rentcast-Remaining": (await getRemainingRequests(supabase)).toString(),
        },
      });
    }

    // Rate limit check before calling Rentcast
    if (!(await canMakeRequest(supabase))) {
      // Return stale cached data if available, otherwise empty
      const { data: stale } = await supabase
        .from("listings")
        .select("*")
        .gte("latitude", snapped.south)
        .lte("latitude", snapped.north)
        .gte("longitude", snapped.west)
        .lte("longitude", snapped.east);

      return NextResponse.json(stale ?? [], {
        headers: {
          "X-Cache-Stale": "true",
          "X-Rentcast-Remaining": "0",
        },
      });
    }

    // Cache miss — expand bbox by 40% to prefetch surrounding area, clamped to county bounds
    const expandedBbox: BoundingBox = clampToCounty(expandBbox(snapped, 0.4));
    const results = await searchListings(expandedBbox);
    await recordRequest(supabase);

    if (results.length === 0) {
      // Mark area as searched with no results so future requests skip Rentcast
      await supabase.from("search_cache").insert({
        bbox: `SRID=4326;POLYGON((${expandedBbox.west} ${expandedBbox.south}, ${expandedBbox.east} ${expandedBbox.south}, ${expandedBbox.east} ${expandedBbox.north}, ${expandedBbox.west} ${expandedBbox.north}, ${expandedBbox.west} ${expandedBbox.south}))`,
        listing_count: 0,
      });
      return NextResponse.json([], {
        headers: { "X-Rentcast-Remaining": (await getRemainingRequests(supabase)).toString() },
      });
    }

    // --- Batch safety lookup: 1 RPC instead of N individual calls ---
    // Cast to any: get_safety_at_points is a new function not yet in the generated DB types.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data: safetyData, error: safetyError } = await (supabase as any).rpc("get_safety_at_points", {
      lats: results.map((r) => r.latitude),
      lngs: results.map((r) => r.longitude),
    }) as { data: Array<{
      idx: number;
      cancer_tract_geoid: string | null;
      cancer_sir: number | null;
      cancer_prevalence: number | null;
      flood_zone: string | null;
      flood_risk: string | null;
      flood_event_count: number | null;
    }> | null; error: { message: string } | null };

    if (safetyError) {
      console.error("Batch safety lookup failed:", safetyError.message);
    }

    // WITH ORDINALITY produces 1-based idx; build a map for O(1) access
    const safetyByIdx = new Map<number, NonNullable<typeof safetyData>[number]>();
    if (safetyData) {
      for (const row of safetyData) {
        safetyByIdx.set(row.idx, row);
      }
    }

    // Set the cache window explicitly. The column defaults only apply on insert, so
    // a listing that is already stored would otherwise keep its old, expired window
    // and never be served again.
    const fetchedAt = new Date();
    const expiresAt = new Date(
      fetchedAt.getTime() + LISTING_CACHE_TTL_HOURS * 60 * 60 * 1000
    );

    // Build listing objects synchronously — no I/O in this loop
    const listings = results.map((r, i) => {
      const safety = safetyByIdx.get(i + 1); // 1-based ordinality
      const scores = computeSafetyScore(
        safety?.cancer_sir ?? null,
        (safety?.flood_risk as FloodRiskLevel) ?? null,
        safety?.flood_event_count ?? null
      );

      return {
        external_id: r.id,
        address: r.addressLine1 || r.formattedAddress,
        city: r.city,
        state: r.state,
        zipcode: r.zipCode,
        county: r.county ?? null,
        latitude: r.latitude,
        longitude: r.longitude,
        point: `SRID=4326;POINT(${r.longitude} ${r.latitude})`,
        price: r.price ?? null,
        bedrooms: r.bedrooms ?? null,
        bathrooms: r.bathrooms ?? null,
        sqft: r.squareFootage ?? null,
        lot_sqft: r.lotSize ?? null,
        year_built: r.yearBuilt ?? null,
        home_type: normalizePropertyType(r.propertyType),
        listing_status: "FOR_SALE",
        listing_type: r.listingType ?? null,
        days_on_market: r.daysOnMarket ?? null,
        listed_date: r.listedDate ?? null,
        mls_name: r.mlsName ?? null,
        listing_agent_name: r.listingAgent?.name ?? null,
        listing_office_name: r.listingOffice?.name ?? null,
        cancer_tract_geoid: safety?.cancer_tract_geoid ?? null,
        cancer_sir: safety?.cancer_sir ?? null,
        flood_zone_code: safety?.flood_zone ?? null,
        flood_risk_level: safety?.flood_risk ?? null,
        // No tract means no data behind the score: store "unknown", not a neutral 50
        safety_score: safety?.cancer_tract_geoid ? scores.total : null,
        fetched_at: fetchedAt.toISOString(),
        expires_at: expiresAt.toISOString(),
      };
    });

    // --- Batch upsert: 1 request instead of N ---
    // Select the stored rows back so the response carries DB-managed columns (price flags).
    const { data: saved, error: upsertError } = await supabase
      .from("listings")
      .upsert(listings, { onConflict: "external_id" })
      .select();

    if (upsertError) {
      console.error("Batch listing upsert failed:", upsertError.message, upsertError.details);
      // Nothing was stored, so don't mark the area as cached
      return NextResponse.json(listings, {
        headers: { "X-Rentcast-Remaining": (await getRemainingRequests(supabase)).toString() },
      });
    }

    // Mark area as cached only after listings are persisted, so a timeout doesn't
    // poison the cache with an empty area
    await supabase.from("search_cache").insert({
      bbox: `SRID=4326;POLYGON((${expandedBbox.west} ${expandedBbox.south}, ${expandedBbox.east} ${expandedBbox.south}, ${expandedBbox.east} ${expandedBbox.north}, ${expandedBbox.west} ${expandedBbox.north}, ${expandedBbox.west} ${expandedBbox.south}))`,
      listing_count: listings.length,
      expires_at: expiresAt.toISOString(),
    });

    return NextResponse.json(saved, {
      headers: { "X-Rentcast-Remaining": (await getRemainingRequests(supabase)).toString() },
    });
  } catch (error) {
    console.error("Listings API error:", error);
    return NextResponse.json(
      { error: "Failed to fetch listings" },
      { status: 500 }
    );
  }
}
