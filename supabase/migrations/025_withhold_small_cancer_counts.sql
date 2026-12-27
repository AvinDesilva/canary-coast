-- Withhold cancer rates based on fewer than 11 observed cases from the map overlay,
-- as the listing panel already does (MIN_CANCER_CASES in src/lib/constants.ts).
-- With so few cases a rate is mostly chance: one tract with 3 cases has an SIR of 72.6.
--
-- census_tracts has no case count for all cancers combined, so the overall rate uses
-- the sum of the 17 types in tract_cancer_data. A tract without counts is withheld.
--
-- Apply after the matching frontend is deployed: the earlier one colors a tract that
-- has no rate for a cancer type by its overall rate.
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
        'geometry', ST_AsGeoJSON(
          ST_SimplifyPreserveTopology(t.geometry, 0.001)
        )::json
      )
    ), '[]'::json)
  )
  FROM census_tracts t
  LEFT JOIN cases c ON c.tract_geoid = t.geoid
  WHERE t.geometry IS NOT NULL;
$$ LANGUAGE sql STABLE;
