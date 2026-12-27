import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";

// A cached response would never reach the database, which defeats the purpose.
export const dynamic = "force-dynamic";

/**
 * Run one small query so Supabase counts the project as active.
 *
 * Supabase pauses Free plan projects that get too few database queries over
 * 7 days. The "supabase-keep-alive" schedule in vercel.json calls this route.
 * The route is public: it is read-only and returns no data.
 */
export async function GET() {
  const supabase = createServiceClient();
  if (!supabase) return failed("Supabase environment variables are not set");

  try {
    const { data, error } = await supabase.from("census_tracts").select("geoid").limit(1);

    if (error) return failed(error);
    if (data.length === 0) return failed("census_tracts returned no rows");
  } catch (error) {
    return failed(error);
  }

  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}

function failed(reason: unknown) {
  console.error("Supabase keep-alive failed:", reason);
  return NextResponse.json(
    { ok: false },
    { status: 503, headers: { "Cache-Control": "no-store" } }
  );
}
