import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { MIN_CANCER_CASES } from "@/lib/constants";
import type { TractCancerResponse } from "@/types/safety";

/**
 * Published cancer SIRs by type for one census tract.
 *
 * Types with fewer than MIN_CANCER_CASES cases are named but their figures are
 * withheld: small counts give unstable ratios and could identify residents.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ geoid: string }> }
) {
  const { geoid } = await params;

  if (!/^\d{11}$/.test(geoid)) {
    return NextResponse.json({ error: "Invalid census tract" }, { status: 400 });
  }

  const supabase = createServiceClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Cancer data is not configured" },
      { status: 503 }
    );
  }

  const { data, error } = await supabase
    .from("tract_cancer_data")
    .select("cancer_type, sir, observed_cases, confidence_low, confidence_high")
    .eq("tract_geoid", geoid)
    .order("cancer_type");

  if (error) {
    console.error("Cancer API error:", error);
    return NextResponse.json(
      { error: "Failed to fetch cancer data" },
      { status: 500 }
    );
  }

  const isReportable = (row: (typeof data)[number]) =>
    row.sir !== null && (row.observed_cases ?? 0) >= MIN_CANCER_CASES;

  const body: TractCancerResponse = {
    rates: data.filter(isReportable),
    withheld_types: data
      .filter((row) => !isReportable(row))
      .map((row) => row.cancer_type),
  };
  return NextResponse.json(body);
}
