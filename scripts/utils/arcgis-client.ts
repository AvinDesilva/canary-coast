export interface ArcGISQueryOptions {
  serviceUrl: string;
  layerId: number;
  where?: string;
  outFields?: string;
  pageSize?: number;
  outSR?: number;
  returnGeometry?: boolean;
  /** Set to a unique field so pages can't overlap or skip rows. */
  orderByFields?: string;
}

const RETRY_DELAY_MS = 1000;

async function fetchJson(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  // ArcGIS reports many failures as HTTP 200 with an error body
  if (data.error) throw new Error(data.error.message || "ArcGIS error");
  return data;
}

/**
 * Fetch every feature matching a query, or throw. A partial result is never
 * returned: callers store what they get, so missing rows would go unnoticed.
 */
export async function queryArcGIS(
  options: ArcGISQueryOptions
): Promise<GeoJSON.FeatureCollection> {
  const {
    serviceUrl,
    layerId,
    where = "1=1",
    outFields = "*",
    pageSize = 2000,
    outSR,
    returnGeometry = true,
    orderByFields,
  } = options;

  const queryUrl = `${serviceUrl}/${layerId}/query`;
  const { count } = await fetchJson(
    `${queryUrl}?${new URLSearchParams({ where, returnCountOnly: "true", f: "json" })}`
  );
  if (typeof count !== "number") {
    throw new Error(`ArcGIS returned no feature count for ${queryUrl}`);
  }

  const allFeatures: GeoJSON.Feature[] = [];
  let size = pageSize;

  while (allFeatures.length < count) {
    const offset = allFeatures.length;
    const params = new URLSearchParams({
      where,
      outFields,
      f: "geojson",
      resultRecordCount: String(size),
      resultOffset: String(offset),
      returnGeometry: returnGeometry ? "true" : "false",
      ...(outSR ? { outSR: String(outSR) } : {}),
      ...(orderByFields ? { orderByFields } : {}),
    });

    let features: GeoJSON.Feature[];
    try {
      features = (await fetchJson(`${queryUrl}?${params}`)).features ?? [];
    } catch (err) {
      // Servers fail on pages with too much geometry, so retry with a smaller one
      if (size === 1) {
        throw new Error(`ArcGIS query failed at offset ${offset} of ${count}: ${err}`);
      }
      size = Math.max(1, Math.floor(size / 4));
      console.warn(`ArcGIS page failed at offset=${offset} (${err}); retrying with page size ${size}`);
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
      continue;
    }

    if (features.length === 0) {
      throw new Error(`ArcGIS returned only ${offset} of ${count} features`);
    }
    allFeatures.push(...features);
    console.log(`Fetched ${allFeatures.length} of ${count} features`);
  }

  return {
    type: "FeatureCollection",
    features: allFeatures,
  };
}
