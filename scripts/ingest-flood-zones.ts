/**
 * Ingest FEMA National Flood Hazard Layer data for Harris County.
 *
 * Queries FEMA NFHL MapServer Layer 28 (Flood Hazard Zones)
 * for polygons with DFIRM_ID matching Harris County, then replaces the
 * contents of flood_zones. Old rows are deleted only after every new row is
 * stored, so a failed run leaves the existing data in place.
 *
 * Usage: npx tsx scripts/ingest-flood-zones.ts
 */

import { getAdminClient } from "./utils/supabase-admin";
import { queryArcGIS } from "./utils/arcgis-client";

const FEMA_SERVICE_URL =
  "https://hazards.fema.gov/arcgis/rest/services/public/NFHL/MapServer";
const FLOOD_LAYER_ID = 28;

async function main() {
  const supabase = getAdminClient();

  console.log("Fetching Harris County flood zones from FEMA NFHL...");

  const geojson = await queryArcGIS({
    serviceUrl: FEMA_SERVICE_URL,
    layerId: FLOOD_LAYER_ID,
    where: "DFIRM_ID LIKE '48201C%'",
    outFields: "FLD_ZONE,ZONE_SUBTY,SFHA_TF,STATIC_BFE",
    orderByFields: "OBJECTID",
  });

  console.log(`Fetched ${geojson.features.length} flood zone polygons`);

  const missingGeometry = geojson.features.filter((f) => !f.geometry).length;
  if (geojson.features.length === 0 || missingGeometry > 0) {
    throw new Error(
      `Unusable FEMA response: ${geojson.features.length} features, ${missingGeometry} without geometry`
    );
  }

  // Marks this run's rows, so they can be told apart from the ones they replace
  const ingestedAt = new Date().toISOString();

  const rows = geojson.features.map((feature) => {
    const props = feature.properties || {};
    // Wrap Polygon in MultiPolygon if needed to match schema
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const geom: any = feature.geometry;
    return {
      fld_zone: props.FLD_ZONE || "X",
      zone_subtype: props.ZONE_SUBTY || null,
      sfha_tf: props.SFHA_TF === "T" || props.SFHA_TF === true,
      static_bfe: props.STATIC_BFE ?? null,
      geometry:
        geom.type === "Polygon"
          ? { type: "MultiPolygon", coordinates: [geom.coordinates] }
          : geom,
      ingested_at: ingestedAt,
    };
  });

  try {
    let inserted = 0;
    for (const batch of batchBySize(rows)) {
      const { error } = await supabase.from("flood_zones").insert(batch);
      if (error) throw new Error(`Insert failed after ${inserted} zones: ${error.message}`);
      inserted += batch.length;
      console.log(`Progress: ${inserted} of ${rows.length} inserted`);
    }

    const { count, error } = await supabase
      .from("flood_zones")
      .select("id", { count: "exact", head: true })
      .eq("ingested_at", ingestedAt);
    if (error || count !== rows.length) {
      throw new Error(`Expected ${rows.length} new zones, found ${count} (${error?.message ?? "no error"})`);
    }
  } catch (err) {
    const { error } = await supabase.from("flood_zones").delete().eq("ingested_at", ingestedAt);
    console.error(
      error
        ? `Could not remove this run's rows (ingested_at = ${ingestedAt}): ${error.message}`
        : "Removed this run's rows. The previous flood zones are unchanged."
    );
    throw err;
  }

  const { count: removed, error: deleteError } = await supabase
    .from("flood_zones")
    .delete({ count: "exact" })
    .neq("ingested_at", ingestedAt);
  if (deleteError) {
    throw new Error(
      `New zones are stored, but the old ones could not be removed: ${deleteError.message}. ` +
        `Delete flood_zones rows where ingested_at is not ${ingestedAt}.`
    );
  }

  console.log(`Stored ${rows.length} flood zones and removed ${removed} old ones.`);

  // The map draws a simplified copy, which has to be rebuilt from the new zones
  const { error: overlayError } = await supabase.rpc("refresh_flood_overlay" as never);
  if (overlayError) {
    throw new Error(
      `Zones are stored, but the map overlay is out of date: ${overlayError.message}. ` +
        "Run SELECT refresh_flood_overlay(); in the Supabase SQL editor."
    );
  }

  console.log("Done. Map overlay rebuilt.");
}

// A few zones are over 2 MB on their own, so batch by size as well as by count
const MAX_BATCH_ROWS = 200;
const MAX_BATCH_BYTES = 1_000_000;

function batchBySize<T>(rows: T[]): T[][] {
  const batches: T[][] = [];
  let batch: T[] = [];
  let bytes = 0;
  for (const row of rows) {
    const size = JSON.stringify(row).length;
    if (batch.length > 0 && (batch.length >= MAX_BATCH_ROWS || bytes + size > MAX_BATCH_BYTES)) {
      batches.push(batch);
      batch = [];
      bytes = 0;
    }
    batch.push(row);
    bytes += size;
  }
  if (batch.length > 0) batches.push(batch);
  return batches;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
