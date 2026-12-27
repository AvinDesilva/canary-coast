import type mapboxgl from "mapbox-gl";

/**
 * Id of the base map's lowest label layer. Fill overlays go right below it, so
 * place names, and the pins added on top of them, stay readable.
 */
export function firstLabelLayerId(map: mapboxgl.Map): string | undefined {
  return map.getStyle()?.layers.find((layer) => layer.type === "symbol")?.id;
}
