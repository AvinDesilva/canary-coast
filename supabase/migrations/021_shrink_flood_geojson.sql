-- Trim the flood overlay response so the complete FEMA dataset still fits.
--
-- With all 10,805 Harris County zones the overlay is about 4.54 MB, over
-- Vercel's 4.5 MB function response limit. ST_AsGeoJSON writes 9 decimal
-- places by default; 5 (about 1 m) is far finer than the 0.001 degree
-- simplification already applied, and brings the response to about 3.7 MB.
--
-- Apply this before running scripts/ingest-flood-zones.ts.

CREATE OR REPLACE FUNCTION get_flood_geojson()
RETURNS json AS $$
  SELECT json_build_object(
    'type', 'FeatureCollection',
    'features', COALESCE(json_agg(
      json_build_object(
        'type', 'Feature',
        'properties', json_build_object(
          'fld_zone', fld_zone,
          'risk_level', risk_level,
          'sfha_tf', sfha_tf
        ),
        'geometry', ST_AsGeoJSON(
          ST_SimplifyPreserveTopology(geometry, 0.001), 5
        )::json
      )
    ), '[]'::json)
  )
  FROM flood_zones;
$$ LANGUAGE sql STABLE;
