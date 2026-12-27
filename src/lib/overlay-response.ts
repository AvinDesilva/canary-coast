import { NextResponse } from "next/server";
import { DEMO_MODE } from "@/lib/constants";
import { createServiceClient } from "@/lib/supabase/server";

type OverlayRpc =
  | "get_cancer_geojson"
  | "get_flood_geojson"
  | "get_facilities_geojson"
  | "get_historical_flood_geojson";

/**
 * Serve a map overlay from Supabase.
 *
 * Sample data is only returned in demo mode, where the UI labels it as sample.
 * Any other failure is a 503, so sample data never stands in for real health
 * or flood data. An empty layer also counts as a failure: it means ingestion
 * hasn't run, and a blank map would read as "no risk here".
 */
export async function overlayResponse(rpc: OverlayRpc, sample: GeoJSON.FeatureCollection) {
  if (DEMO_MODE) return NextResponse.json(sample);

  const supabase = createServiceClient();
  if (!supabase) return unavailable(rpc, "SUPABASE_SERVICE_ROLE_KEY is not set");

  try {
    // Cast to any: get_historical_flood_geojson is not in the generated DB types.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabase as any).rpc(rpc);

    if (error) return unavailable(rpc, error);
    if (!Array.isArray(data?.features) || data.features.length === 0) {
      return unavailable(rpc, "no features returned");
    }

    return NextResponse.json(data, {
      headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" },
    });
  } catch (error) {
    return unavailable(rpc, error);
  }
}

function unavailable(rpc: OverlayRpc, reason: unknown) {
  console.error(`Overlay ${rpc} unavailable:`, reason);
  return NextResponse.json(
    { error: "Overlay data unavailable" },
    { status: 503, headers: { "Cache-Control": "no-store" } }
  );
}
