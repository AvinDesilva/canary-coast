"use client";

import { useEffect } from "react";
import type mapboxgl from "mapbox-gl";
import { MOCK_FLOOD_GEOJSON } from "@/lib/mock-data";
import { DEMO_MODE, FLOOD_ZONE_STYLES, MAP_LAND_COLOR } from "@/lib/constants";
import { firstLabelLayerId } from "@/lib/map-layers";

const SOURCE_ID = "flood-source";
const LAYER_ID = "flood-layer";

/** Build a `match` on the zone's risk level from one value per zone. */
function byLevel(key: "color" | "opacity", fallback: string | number) {
  return [
    "match",
    ["get", "risk_level"],
    ...FLOOD_ZONE_STYLES.flatMap((zone) => [zone.level, zone[key]]),
    fallback,
  ] as unknown as mapboxgl.Expression;
}

interface FloodOverlayProps {
  map: mapboxgl.Map;
  geojson?: GeoJSON.FeatureCollection;
}

export default function FloodOverlay({ map, geojson }: FloodOverlayProps) {
  useEffect(() => {
    const data = geojson || (DEMO_MODE ? MOCK_FLOOD_GEOJSON : null);
    if (!data) return;

    if (!map.getSource(SOURCE_ID)) {
      // Simplifying per zone would reopen gaps between neighbors
      map.addSource(SOURCE_ID, { type: "geojson", data, tolerance: 0 });
      map.addLayer(
        {
          id: LAYER_ID,
          type: "fill",
          source: SOURCE_ID,
          filter: ["in", ["get", "risk_level"], ["literal", FLOOD_ZONE_STYLES.map((zone) => zone.level)]],
          paint: {
            "fill-color": byLevel("color", MAP_LAND_COLOR),
            "fill-opacity": byLevel("opacity", 0),
            // Neighboring zones share edges; outlines there would add clutter
            "fill-antialias": false,
          },
        },
        firstLabelLayerId(map)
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
  }, [map, geojson]);

  return null;
}
