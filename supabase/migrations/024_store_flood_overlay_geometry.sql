-- Store the simplified flood geometry instead of computing it on every request.
--
-- Simplifying every zone takes 4 to 16 seconds on the live database, and API
-- requests are cancelled after 8, so the flood overlay fails whenever its CDN
-- copy is missing (for example, after a deploy). A generated column is computed
-- once per row on insert, so imports keep it up to date without extra steps.
--
-- Adding the column rewrites flood_zones, which blocks reads for some seconds.

ALTER TABLE flood_zones
  ADD COLUMN IF NOT EXISTS overlay_geometry GEOMETRY
  GENERATED ALWAYS AS (ST_SimplifyPreserveTopology(geometry, 0.001)) STORED;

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
        'geometry', ST_AsGeoJSON(overlay_geometry, 5)::json
      )
    ), '[]'::json)
  )
  FROM flood_zones;
$$ LANGUAGE sql STABLE;
