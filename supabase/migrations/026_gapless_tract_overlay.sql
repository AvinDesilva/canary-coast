-- Close the gaps between census tracts on the cancer overlay.
--
-- The overlay simplified each tract on its own, so two neighbors kept different
-- points along their shared border and dark slivers showed between them. Here every
-- shared border is simplified once, as a line, and the tracts are rebuilt from those
-- lines, so neighbors always meet exactly.
--
-- Stored, because it depends on all tracts together and takes a few seconds.
-- Run refresh_tract_overlay_geometry() again whenever tract geometry changes.

ALTER TABLE census_tracts
  ADD COLUMN IF NOT EXISTS overlay_geometry GEOMETRY(MultiPolygon, 4326);

CREATE OR REPLACE FUNCTION refresh_tract_overlay_geometry()
RETURNS void AS $$
  WITH borders AS (
    -- Every border once, split where three or more tracts meet
    SELECT (ST_Dump(ST_LineMerge(ST_UnaryUnion(ST_Collect(ST_Boundary(geometry)))))).geom AS line
    FROM census_tracts
    WHERE geometry IS NOT NULL
  ),
  simplified AS (
    -- 0.0001 degrees is about 10 m. End points never move; closed rings must not collapse.
    SELECT ST_UnaryUnion(ST_Collect(
      CASE WHEN ST_IsClosed(line)
        THEN ST_SimplifyPreserveTopology(line, 0.0001)
        ELSE ST_Simplify(line, 0.0001)
      END
    )) AS lines
    FROM borders
  ),
  faces AS (
    SELECT (ST_Dump(ST_Polygonize(lines))).geom AS face FROM simplified
  ),
  rebuilt AS (
    SELECT tract.id, ST_Multi(ST_Union(faces.face)) AS geometry
    FROM faces
    JOIN LATERAL (
      SELECT t.id
      FROM census_tracts t
      WHERE ST_Intersects(t.geometry, ST_PointOnSurface(faces.face))
      LIMIT 1
    ) tract ON true
    GROUP BY tract.id
  )
  UPDATE census_tracts t
  SET overlay_geometry = rebuilt.geometry
  FROM rebuilt
  WHERE t.id = rebuilt.id;
$$ LANGUAGE sql;

REVOKE EXECUTE ON FUNCTION refresh_tract_overlay_geometry() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION refresh_tract_overlay_geometry() TO service_role;

SELECT refresh_tract_overlay_geometry();

-- Same as migration 025, except for the geometry.
CREATE OR REPLACE FUNCTION get_cancer_geojson()
RETURNS json AS $$
  WITH cases AS (
    SELECT
      tract_geoid,
      SUM(observed_cases)                                            AS overall,
      SUM(observed_cases) FILTER (WHERE cancer_type = 'brain')    AS brain,
      SUM(observed_cases) FILTER (WHERE cancer_type = 'lung')     AS lung,
      SUM(observed_cases) FILTER (WHERE cancer_type = 'breast')   AS breast,
      SUM(observed_cases) FILTER (WHERE cancer_type = 'prostate') AS prostate,
      SUM(observed_cases) FILTER (WHERE cancer_type = 'colon')    AS colon
    FROM tract_cancer_data
    GROUP BY tract_geoid
  )
  SELECT json_build_object(
    'type', 'FeatureCollection',
    'features', COALESCE(json_agg(
      json_build_object(
        'type', 'Feature',
        'properties', json_build_object(
          'geoid',               t.geoid,
          'cancer_sir_overall',  CASE WHEN c.overall  >= 11 THEN t.cancer_sir_overall  END,
          'cancer_sir_brain',    CASE WHEN c.brain    >= 11 THEN t.cancer_sir_brain    END,
          'cancer_sir_lung',     CASE WHEN c.lung     >= 11 THEN t.cancer_sir_lung     END,
          'cancer_sir_breast',   CASE WHEN c.breast   >= 11 THEN t.cancer_sir_breast   END,
          'cancer_sir_prostate', CASE WHEN c.prostate >= 11 THEN t.cancer_sir_prostate END,
          'cancer_sir_colon',    CASE WHEN c.colon    >= 11 THEN t.cancer_sir_colon    END
        ),
        'geometry', ST_AsGeoJSON(COALESCE(t.overlay_geometry, t.geometry), 5)::json
      )
    ), '[]'::json)
  )
  FROM census_tracts t
  LEFT JOIN cases c ON c.tract_geoid = t.geoid
  WHERE t.geometry IS NOT NULL;
$$ LANGUAGE sql STABLE;
