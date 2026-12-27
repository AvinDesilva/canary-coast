-- Draw flood zones at about 10 m detail instead of 110 m.
--
-- The overlay simplified each zone on its own to 0.001 degrees, which turned curved
-- floodplains into spikes at street zoom and left gaps between neighbors. As in
-- migration 026, every shared border is now simplified once and the areas are rebuilt
-- from those lines. Zones that are drawn alike are merged, and minimal-risk zones are
-- left out because the map doesn't draw them.
--
-- Stored, because it depends on all zones together and takes too long per request.
-- Run refresh_flood_overlay() again whenever flood_zones changes.
--
-- get_flood_geojson() and flood_zones.overlay_geometry stay, so that the site keeps
-- working until the version that reads get_flood_overlay_geojson() is deployed.

CREATE TABLE IF NOT EXISTS flood_overlay (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  risk_level TEXT NOT NULL,
  geometry   GEOMETRY(Polygon, 4326) NOT NULL
);

-- No policies: only the API route reads this, with the service role.
ALTER TABLE flood_overlay ENABLE ROW LEVEL SECURITY;

-- Works through the county in 0.1 degree cells: rebuilding every zone at once needs
-- about 2.5 GB of memory, far more than the live database has. Borders end exactly on
-- the straight cell edges, so areas in neighboring cells still meet.
-- API calls are cancelled after 8 seconds by default, and this takes longer.
CREATE OR REPLACE FUNCTION refresh_flood_overlay()
RETURNS void AS $$
DECLARE
  cell GEOMETRY;
BEGIN
  DELETE FROM flood_overlay WHERE true;

  FOR cell IN
    SELECT grid.geom
    FROM ST_SquareGrid(0.1, (SELECT ST_SetSRID(ST_Extent(geometry)::geometry, 4326) FROM flood_zones)) AS grid
  LOOP
    WITH borders AS (
      -- Every border once, split where three or more zones meet
      SELECT (ST_Dump(ST_LineMerge(ST_UnaryUnion(ST_Collect(
        ST_ClipByBox2D(ST_Boundary(geometry), cell::box2d)
      ))))).geom AS line
      FROM flood_zones
      WHERE risk_level IN ('very_high', 'high', 'moderate') AND geometry && cell
    ),
    simplified AS (
      -- 0.0001 degrees is about 10 m. End points never move; closed rings must not collapse.
      SELECT ST_Collect(
        CASE WHEN ST_IsClosed(line)
          THEN ST_SimplifyPreserveTopology(line, 0.0001)
          ELSE ST_Simplify(line, 0.0001)
        END
      ) AS lines
      FROM borders
    ),
    faces AS (
      -- With no borders inside, the cell itself is the only face
      SELECT (ST_Dump(ST_Polygonize(
        ST_UnaryUnion(ST_Collect(ST_Boundary(cell), COALESCE(lines, ST_Boundary(cell))))
      ))).geom AS face
      FROM simplified
    ),
    labelled AS (
      -- Faces outside every drawn zone drop out here
      SELECT faces.face, zone.risk_level
      FROM faces
      JOIN LATERAL (
        SELECT z.risk_level
        FROM flood_zones z
        WHERE z.risk_level IN ('very_high', 'high', 'moderate')
          AND ST_Intersects(z.geometry, ST_PointOnSurface(faces.face))
        ORDER BY array_position(ARRAY['very_high', 'high', 'moderate'], z.risk_level)
        LIMIT 1
      ) zone ON true
    )
    INSERT INTO flood_overlay (risk_level, geometry)
    SELECT risk_level, (ST_Dump(ST_Union(face))).geom
    FROM labelled
    GROUP BY risk_level;
  END LOOP;
END;
$$ LANGUAGE plpgsql SET statement_timeout = '5min';

REVOKE EXECUTE ON FUNCTION refresh_flood_overlay() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION refresh_flood_overlay() TO service_role;

SELECT refresh_flood_overlay();

CREATE OR REPLACE FUNCTION get_flood_overlay_geojson()
RETURNS json AS $$
  SELECT json_build_object(
    'type', 'FeatureCollection',
    'features', COALESCE(json_agg(
      json_build_object(
        'type', 'Feature',
        'properties', json_build_object('risk_level', risk_level),
        'geometry', ST_AsGeoJSON(geometry, 5)::json
      )
    ), '[]'::json)
  )
  FROM flood_overlay;
$$ LANGUAGE sql STABLE;
