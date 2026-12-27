import { MIN_CANCER_CASES } from "@/lib/constants";
import type { CancerTypeRate, TractCancerResponse } from "@/types/safety";

/**
 * Splits one tract's rows into reportable rates, types withheld for having too
 * few cases, and types with no published figure.
 */
export function groupCancerRates(rows: CancerTypeRate[]): TractCancerResponse {
  const result: TractCancerResponse = {
    rates: [],
    withheld_types: [],
    unavailable_types: [],
  };
  for (const row of rows) {
    if (row.observed_cases !== null && row.observed_cases < MIN_CANCER_CASES) {
      result.withheld_types.push(row.cancer_type);
    } else if (row.observed_cases === null || row.sir === null) {
      result.unavailable_types.push(row.cancer_type);
    } else {
      result.rates.push(row);
    }
  }
  return result;
}
