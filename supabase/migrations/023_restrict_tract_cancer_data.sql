-- The app reads this table only through /api/cancer/tract/[geoid], which uses the
-- service role and withholds rates based on small case counts. Without a policy,
-- row level security blocks reads with the public anon key.
DROP POLICY IF EXISTS "anon_select" ON public.tract_cancer_data;
