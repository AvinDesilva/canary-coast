import { overlayResponse } from "@/lib/overlay-response";
import { MOCK_FACILITIES_GEOJSON } from "@/lib/mock-data";

export async function GET() {
  return overlayResponse("get_facilities_geojson", MOCK_FACILITIES_GEOJSON);
}
