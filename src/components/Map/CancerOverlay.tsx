"use client";

import { useEffect } from "react";
import type mapboxgl from "mapbox-gl";
import { MOCK_CANCER_GEOJSON } from "@/lib/mock-data";
import { CANCER_RATE_STEPS, DEMO_MODE, MAP_LAND_COLOR } from "@/lib/constants";
import type { CancerTypeValue } from "@/lib/constants";
import { firstLabelLayerId } from "@/lib/map-layers";

const SOURCE_ID = "cancer-source";
const LAYER_ID = "cancer-layer";

/**
 * Paint values per rate step. A tract without a rate for this cancer type stays
 * uncolored: showing another type's rate in its place would be misleading.
 */
function buildPaint(cancerType: CancerTypeValue) {
  const sir = ["get", `cancer_sir_${cancerType}`];
  const byStep = (key: "color" | "opacity", noRate: string | number) => {
    const [first, ...rest] = CANCER_RATE_STEPS;
    return [
      "case",
      ["!=", ["typeof", sir], "number"],
      noRate,
      ["step", sir, first[key], ...rest.flatMap((step) => [step.min, step[key]])],
    ] as unknown as mapboxgl.Expression;
  };
  return {
    "fill-color": byStep("color", MAP_LAND_COLOR),
    "fill-opacity": byStep("opacity", 0),
    "fill-outline-color": MAP_LAND_COLOR,
  };
}

interface CancerOverlayProps {
  map: mapboxgl.Map;
  geojson?: GeoJSON.FeatureCollection;
  cancerType?: CancerTypeValue;
}

export default function CancerOverlay({ map, geojson, cancerType = "overall" }: CancerOverlayProps) {
  useEffect(() => {
    const data = geojson || (DEMO_MODE ? MOCK_CANCER_GEOJSON : null);
    if (!data) return;

    if (!map.getSource(SOURCE_ID)) {
      map.addSource(SOURCE_ID, { type: "geojson", data });
      map.addLayer(
        {
          id: LAYER_ID,
          type: "fill",
          source: SOURCE_ID,
          paint: buildPaint(cancerType),
        },
        map.getLayer("flood-layer") ? "flood-layer" : firstLabelLayerId(map)
      );
    } else {
      (map.getSource(SOURCE_ID) as mapboxgl.GeoJSONSource).setData(data);
    }

    return () => {
      try {
        if (map.getLayer(LAYER_ID)) map.removeLayer(LAYER_ID);
        if (map.getSource(SOURCE_ID)) map.removeSource(SOURCE_ID);
      } catch {
        // Map already removed by parent cleanup
      }
    };
  }, [map, geojson]); // eslint-disable-line react-hooks/exhaustive-deps

  // Update the paint when cancer type changes (layer already exists)
  useEffect(() => {
    if (!map.getLayer(LAYER_ID)) return;
    const paint = buildPaint(cancerType);
    map.setPaintProperty(LAYER_ID, "fill-color", paint["fill-color"]);
    map.setPaintProperty(LAYER_ID, "fill-opacity", paint["fill-opacity"]);
  }, [map, cancerType]);

  return null;
}
