import { overlayResponse } from "@/lib/overlay-response";
import { MOCK_HISTORICAL_FLOODS_GEOJSON } from "@/lib/mock-data";

export async function GET() {
  return overlayResponse("get_historical_flood_geojson", MOCK_HISTORICAL_FLOODS_GEOJSON);
}
