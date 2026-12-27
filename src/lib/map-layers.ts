import type mapboxgl from "mapbox-gl";
import { MAP_LABEL_COLOR, MAP_LABEL_HALO_COLOR } from "@/lib/constants";

/**
 * Id of the base map's lowest label layer. Fill overlays go right below it, so
 * place names, and the pins added on top of them, stay readable.
 */
export function firstLabelLayerId(map: mapboxgl.Map): string | undefined {
  return map.getStyle()?.layers.find((layer) => layer.type === "symbol")?.id;
}

/**
 * Make the base map's place and street names readable over colored overlays.
 * The dark style's own labels are mid-gray, for use on a near-black map.
 * Call before adding any overlay, so only base map labels are changed.
 */
export function brightenBaseLabels(map: mapboxgl.Map) {
  for (const layer of map.getStyle()?.layers ?? []) {
    if (layer.type !== "symbol" || !layer.layout?.["text-field"]) continue;
    map.setPaintProperty(layer.id, "text-color", MAP_LABEL_COLOR);
    map.setPaintProperty(layer.id, "text-halo-color", MAP_LABEL_HALO_COLOR);
    map.setPaintProperty(layer.id, "text-halo-width", 1.5);
  }
}
