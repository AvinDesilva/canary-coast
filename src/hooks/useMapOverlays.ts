"use client";

import { useState, useCallback, useEffect } from "react";
import { DEMO_MODE } from "@/lib/constants";
import type { CancerTypeValue } from "@/lib/constants";
import { MOCK_FLOOD_GEOJSON, MOCK_CANCER_GEOJSON, MOCK_FACILITIES_GEOJSON, MOCK_AIR_QUALITY_GEOJSON, MOCK_HISTORICAL_FLOODS_GEOJSON } from "@/lib/mock-data";

export interface OverlayState {
  flood: boolean;
  cancer: boolean;
  listings: boolean;
  facilities: boolean;
  airQuality: boolean;
  historicalFloods: boolean;
}

/**
 * Load one overlay's GeoJSON the first time it is switched on. After a failure,
 * switching the overlay off and on again retries.
 */
function useOverlayGeoJSON(active: boolean, url: string, sample: GeoJSON.FeatureCollection) {
  const [geojson, setGeoJSON] = useState<GeoJSON.FeatureCollection | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!active || geojson) return;

    if (DEMO_MODE) {
      Promise.resolve().then(() => setGeoJSON(sample));
      return;
    }

    let cancelled = false;
    fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`${url} returned ${res.status}`);
        return res.json();
      })
      .then((data: GeoJSON.FeatureCollection) => {
        if (cancelled) return;
        setGeoJSON(data);
        setFailed(false);
      })
      .catch((error) => {
        if (cancelled) return;
        console.error(error);
        setFailed(true);
      });

    return () => {
      cancelled = true;
    };
  }, [active, geojson, url, sample]);

  return { geojson, unavailable: active && failed };
}

export function useMapOverlays() {
  const [overlays, setOverlays] = useState<OverlayState>({
    flood: false,
    cancer: true,
    listings: true,
    facilities: false,
    airQuality: false,
    historicalFloods: false,
  });
  const [cancerType, setCancerType] = useState<CancerTypeValue>("overall");

  const flood = useOverlayGeoJSON(overlays.flood, "/api/overlays/flood", MOCK_FLOOD_GEOJSON);
  const cancer = useOverlayGeoJSON(overlays.cancer, "/api/overlays/cancer", MOCK_CANCER_GEOJSON);
  const facilities = useOverlayGeoJSON(overlays.facilities, "/api/overlays/facilities", MOCK_FACILITIES_GEOJSON);
  const airQuality = useOverlayGeoJSON(overlays.airQuality, "/api/overlays/air-quality", MOCK_AIR_QUALITY_GEOJSON);
  const historicalFloods = useOverlayGeoJSON(overlays.historicalFloods, "/api/overlays/historical-floods", MOCK_HISTORICAL_FLOODS_GEOJSON);

  // Labels of the switched-on overlays whose data could not be loaded
  const unavailableOverlays = [
    cancer.unavailable && "Cancer Risk",
    flood.unavailable && "Flood Zones",
    historicalFloods.unavailable && "Flood History",
    facilities.unavailable && "Facilities",
    airQuality.unavailable && "Air Quality",
  ].filter((label): label is string => Boolean(label));

  const toggleOverlay = useCallback((layer: keyof OverlayState) => {
    setOverlays((prev) => ({ ...prev, [layer]: !prev[layer] }));
  }, []);

  return {
    overlays,
    toggleOverlay,
    floodGeoJSON: flood.geojson,
    cancerGeoJSON: cancer.geojson,
    facilitiesGeoJSON: facilities.geojson,
    airQualityGeoJSON: airQuality.geojson,
    historicalFloodsGeoJSON: historicalFloods.geojson,
    unavailableOverlays,
    cancerType,
    setCancerType,
  };
}
