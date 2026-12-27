-- Repair the point lookups that have failed on every call since migration 015.
--
-- 1. COALESCE(<smallint>, 0) yields INTEGER, but all three functions declare
--    flood_event_count as SMALLINT, and RETURN QUERY requires an exact match
--    (error 42804).
-- 2. get_safety_at_point also selected flood_event_count unqualified, which is
--    ambiguous with its own output column of the same name (error 42702).
--
-- Signatures are unchanged, so CREATE OR REPLACE keeps existing grants.
-- flood_event_count is now NULL, not 0, when it is not known (for example, the
-- point is in no census tract): "unknown" must not read as "never flooded".

CREATE OR REPLACE FUNCTION get_safety_at_point(
  lat NUMERIC, lng NUMERIC
) RETURNS TABLE(
  cancer_tract_geoid TEXT,
  cancer_sir NUMERIC,
  cancer_prevalence NUMERIC,
  flood_zone TEXT,
  flood_risk TEXT,
  flood_event_count SMALLINT
) AS $$
DECLARE
  pt GEOMETRY := ST_SetSRID(ST_MakePoint(lng, lat), 4326);
BEGIN
  RETURN QUERY
  SELECT
    ct.geoid,
    ct.cancer_sir_overall,
    ct.cancer_prevalence_pct,
    fz.fld_zone,
    fz.risk_level,
    ct.flood_event_count
  FROM
    (SELECT c.geoid, c.cancer_sir_overall, c.cancer_prevalence_pct, c.flood_event_count
     FROM census_tracts c
     WHERE ST_Contains(c.geometry, pt)
     LIMIT 1) ct
  FULL OUTER JOIN
    (SELECT f.fld_zone, f.risk_level
     FROM flood_zones f
     WHERE ST_Contains(f.geometry, pt)
     ORDER BY
       CASE f.risk_level
         WHEN 'very_high' THEN 1
         WHEN 'high' THEN 2
         WHEN 'moderate' THEN 3
         ELSE 4
       END
     LIMIT 1) fz ON TRUE;
END;
$$ LANGUAGE plpgsql STABLE;

CREATE OR REPLACE FUNCTION get_safety_at_points(
  lats NUMERIC[], lngs NUMERIC[]
) RETURNS TABLE(
  idx INTEGER,
  cancer_tract_geoid TEXT,
  cancer_sir NUMERIC,
  cancer_prevalence NUMERIC,
  flood_zone TEXT,
  flood_risk TEXT,
  flood_event_count SMALLINT
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    pts.idx::INTEGER,
    ct.geoid,
    ct.cancer_sir_overall,
    ct.cancer_prevalence_pct,
    fz.fld_zone,
    fz.risk_level,
    ct.flood_event_count
  FROM unnest(lats, lngs) WITH ORDINALITY AS pts(lat, lng, idx)
  LEFT JOIN LATERAL (
    SELECT c.geoid, c.cancer_sir_overall, c.cancer_prevalence_pct, c.flood_event_count
    FROM census_tracts c
    WHERE ST_Contains(c.geometry, ST_SetSRID(ST_MakePoint(pts.lng, pts.lat), 4326))
    LIMIT 1
  ) ct ON TRUE
  LEFT JOIN LATERAL (
    SELECT f.fld_zone, f.risk_level
    FROM flood_zones f
    WHERE ST_Contains(f.geometry, ST_SetSRID(ST_MakePoint(pts.lng, pts.lat), 4326))
    ORDER BY
      CASE f.risk_level
        WHEN 'very_high' THEN 1
        WHEN 'high' THEN 2
        WHEN 'moderate' THEN 3
        ELSE 4
      END
    LIMIT 1
  ) fz ON TRUE;
END;
$$ LANGUAGE plpgsql STABLE;

CREATE OR REPLACE FUNCTION get_historical_flood_at_point(
  lat NUMERIC, lng NUMERIC
) RETURNS TABLE(
  flood_event_count SMALLINT,
  flood_total_structures INTEGER,
  flood_harvey INTEGER,
  flood_imelda INTEGER,
  flood_tax_day INTEGER,
  flood_memorial_day INTEGER,
  flood_allison INTEGER
) AS $$
DECLARE
  pt GEOMETRY := ST_SetSRID(ST_MakePoint(lng, lat), 4326);
BEGIN
  RETURN QUERY
  SELECT
    ct.flood_event_count,
    COALESCE(ct.flood_total_structures, 0),
    COALESCE(ct.flood_harvey, 0),
    COALESCE(ct.flood_imelda, 0),
    COALESCE(ct.flood_tax_day, 0),
    COALESCE(ct.flood_memorial_day, 0),
    COALESCE(ct.flood_allison, 0)
  FROM census_tracts ct
  WHERE ST_Contains(ct.geometry, pt)
  LIMIT 1;
END;
$$ LANGUAGE plpgsql STABLE;
