import { overlayResponse } from "@/lib/overlay-response";
import { MOCK_FLOOD_GEOJSON } from "@/lib/mock-data";

export async function GET() {
  return overlayResponse("get_flood_overlay_geojson", MOCK_FLOOD_GEOJSON);
}
