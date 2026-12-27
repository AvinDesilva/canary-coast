import { overlayResponse } from "@/lib/overlay-response";
import { MOCK_CANCER_GEOJSON } from "@/lib/mock-data";

export async function GET() {
  return overlayResponse("get_cancer_geojson", MOCK_CANCER_GEOJSON);
}
