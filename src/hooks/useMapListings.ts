"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import type { BoundingBox } from "@/types/geo";
import type { CachedListing } from "@/types/listing";
import { useDebounce } from "./useDebounce";
import { DEMO_MODE, MIN_LISTINGS_ZOOM } from "@/lib/constants";
import { MOCK_LISTINGS } from "@/lib/mock-data";
import { snapBbox, bboxContains, mergeBbox } from "@/lib/bbox-utils";

// Maximum accumulated listings before the oldest batch is evicted.
const MAX_LISTINGS = 2000;

// Coverage resets after this many ms of inactivity to allow data refresh.
const COVERAGE_RESET_MS = 30 * 60 * 1000;

// Why the list looks the way it does, so an empty list can be explained:
// nothing requested yet, zoomed out too far to search, failed, or searched.
export type ListingsStatus = "idle" | "zoomed-out" | "error" | "ready";

export function useMapListings(
  bounds: BoundingBox | null,
  zoom: number,
  onRemainingRequests?: (remaining: number) => void
) {
  const [listings, setListings] = useState<CachedListing[]>([]);
  const [loading, setLoading] = useState(false);
  const [fetchStatus, setFetchStatus] = useState<"idle" | "error" | "ready">("idle");

  // Accumulated listings keyed by external_id for dedup
  const listingMapRef = useRef<Map<string, CachedListing>>(new Map());
  // The union of all previously fetched (snapped) bboxes
  const coveredBboxRef = useRef<BoundingBox | null>(null);
  // Timer to reset coverage after inactivity
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Bounds and zoom are debounced together: a new zoom paired with the previous
  // bounds would search (and cache) the wrong area.
  const viewport = useMemo(() => ({ bounds, zoom }), [bounds, zoom]);
  const debouncedViewport = useDebounce(viewport, 800);

  const resetCoverage = useCallback(() => {
    listingMapRef.current = new Map();
    coveredBboxRef.current = null;
  }, []);

  useEffect(() => {
    const { bounds: debouncedBounds, zoom: debouncedZoom } = debouncedViewport;
    if (!debouncedBounds) return;

    if (DEMO_MODE) {
      const filtered = MOCK_LISTINGS.filter(
        (l) =>
          l.latitude >= debouncedBounds.south &&
          l.latitude <= debouncedBounds.north &&
          l.longitude >= debouncedBounds.west &&
          l.longitude <= debouncedBounds.east
      );
      Promise.resolve().then(() => {
        setListings(filtered);
        setFetchStatus("ready");
      });
      return;
    }

    // Gate: don't fetch when zoomed out too far
    if (debouncedZoom < MIN_LISTINGS_ZOOM) return;

    const snapped = snapBbox(debouncedBounds);

    // Client-side containment check — skip HTTP round-trip if covered
    if (coveredBboxRef.current && bboxContains(coveredBboxRef.current, snapped)) {
      Promise.resolve().then(() => setFetchStatus("ready"));
      return;
    }

    const controller = new AbortController();
    Promise.resolve().then(() => setLoading(true));

    fetch(
      `/api/listings?lat_min=${snapped.south}&lat_max=${snapped.north}&lng_min=${snapped.west}&lng_max=${snapped.east}`,
      { signal: controller.signal }
    )
      .then((res) => {
        const remaining = res.headers.get("X-Rentcast-Remaining");
        if (remaining !== null && onRemainingRequests) {
          onRemainingRequests(Number(remaining));
        }
        if (!res.ok) throw new Error(`Listings request failed: ${res.status}`);
        // Out of Rentcast requests with nothing cached is a failure, not an empty area
        const outOfQuota = res.headers.get("X-Cache-Stale") === "true";
        return res.json().then((data: CachedListing[]) => {
          if (!Array.isArray(data) || (outOfQuota && data.length === 0)) {
            throw new Error("Listings unavailable");
          }
          return data;
        });
      })
      .then((data: CachedListing[]) => {
        // Merge into accumulated listing map
        for (const listing of data) {
          listingMapRef.current.set(listing.external_id, listing);
        }

        // Evict oldest entries if over cap
        if (listingMapRef.current.size > MAX_LISTINGS) {
          const keys = Array.from(listingMapRef.current.keys());
          for (let i = 0; i < keys.length - MAX_LISTINGS; i++) {
            listingMapRef.current.delete(keys[i]);
          }
        }

        // Expand covered bbox to include the snapped region
        coveredBboxRef.current = coveredBboxRef.current
          ? mergeBbox(coveredBboxRef.current, snapped)
          : snapped;

        setListings(Array.from(listingMapRef.current.values()));
        setFetchStatus("ready");

        // Reset coverage after inactivity
        if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
        resetTimerRef.current = setTimeout(resetCoverage, COVERAGE_RESET_MS);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        console.error("Listings fetch error:", err);
        setFetchStatus("error");
      })
      .finally(() => {
        // An aborted request must not clear the loading state of its replacement
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => {
      controller.abort();
      setLoading(false);
    };
  }, [debouncedViewport, onRemainingRequests, resetCoverage]);

  // Clean up reset timer on unmount
  useEffect(() => {
    return () => {
      if (resetTimerRef.current) clearTimeout(resetTimerRef.current);
    };
  }, []);

  const status: ListingsStatus =
    !DEMO_MODE && zoom < MIN_LISTINGS_ZOOM ? "zoomed-out" : fetchStatus;

  return { listings, loading, status };
}
