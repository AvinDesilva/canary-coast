"use client";

import { useEffect } from "react";
import type mapboxgl from "mapbox-gl";
import { MOCK_FLOOD_GEOJSON } from "@/lib/mock-data";
import { DEMO_MODE, FLOOD_STRIPE_COLOR, FLOOD_ZONE_STYLES } from "@/lib/constants";
import { firstLabelLayerId } from "@/lib/map-layers";

const SOURCE_ID = "flood-source";
const LAYER_ID = "flood-layer";

const STRIPED_ZONES = FLOOD_ZONE_STYLES.filter((zone) => zone.stripeGap !== null);
const stripeImageId = (level: string) => `flood-stripes-${level}`;

/** Register one seamless diagonal stripe tile per striped zone. */
function addStripeImages(map: mapboxgl.Map) {
  const pixelRatio = 2;
  for (const { level, stripeGap } of STRIPED_ZONES) {
    if (stripeGap === null || map.hasImage(stripeImageId(level))) continue;
    const gap = stripeGap * pixelRatio;
    const size = gap * 4;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) continue;
    ctx.strokeStyle = FLOOD_STRIPE_COLOR;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let x = -size; x <= size * 2; x += gap) {
      ctx.moveTo(x, size);
      ctx.lineTo(x + size, 0);
    }
    ctx.stroke();
    map.addImage(stripeImageId(level), ctx.getImageData(0, 0, size, size), { pixelRatio });
  }
}

/** Build a `match` on the zone's risk level from one value per zone. */
function byLevel<Zone extends { level: string }>(
  zones: readonly Zone[],
  value: (zone: Zone) => string | number,
  fallback: string | number
) {
  return [
    "match",
    ["get", "risk_level"],
    ...zones.flatMap((zone) => [zone.level, value(zone)]),
    fallback,
  ] as unknown as mapboxgl.Expression;
}

/** Solid fills on their own; stripes over cancer rates, so both can be read. */
function applyStyle(map: mapboxgl.Map, striped: boolean) {
  const zones = striped ? STRIPED_ZONES : FLOOD_ZONE_STYLES;
  map.setFilter(LAYER_ID, [
    "in",
    ["get", "risk_level"],
    ["literal", zones.map((zone) => zone.level)],
  ]);
  if (striped) addStripeImages(map);
  map.setPaintProperty(
    LAYER_ID,
    "fill-pattern",
    striped
      ? byLevel(STRIPED_ZONES, (zone) => stripeImageId(zone.level), stripeImageId("high"))
      : undefined
  );
  map.setPaintProperty(
    LAYER_ID,
    "fill-opacity",
    striped ? 0.95 : byLevel(FLOOD_ZONE_STYLES, (zone) => zone.opacity, 0)
  );
}

interface FloodOverlayProps {
  map: mapboxgl.Map;
  geojson?: GeoJSON.FeatureCollection;
  /** Draw stripes instead of solid fills, for when cancer rates are also on. */
  striped?: boolean;
}

export default function FloodOverlay({ map, geojson, striped = false }: FloodOverlayProps) {
  useEffect(() => {
    const data = geojson || (DEMO_MODE ? MOCK_FLOOD_GEOJSON : null);
    if (!data) return;

    if (!map.getSource(SOURCE_ID)) {
      map.addSource(SOURCE_ID, { type: "geojson", data });
      map.addLayer(
        {
          id: LAYER_ID,
          type: "fill",
          source: SOURCE_ID,
          paint: {
            "fill-color": byLevel(FLOOD_ZONE_STYLES, (zone) => zone.color, FLOOD_STRIPE_COLOR),
            // Neighboring zones share edges; outlines there would add clutter
            "fill-antialias": false,
          },
        },
        firstLabelLayerId(map)
      );
      applyStyle(map, striped);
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

  // Restyle in place when cancer rates are switched on or off
  useEffect(() => {
    if (map.getLayer(LAYER_ID)) applyStyle(map, striped);
  }, [map, striped]);

  return null;
}
