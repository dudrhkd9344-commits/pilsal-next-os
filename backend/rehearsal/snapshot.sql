-- Local rehearsal. Session identity is a PostgreSQL role in this fixture.
CREATE ROLE pilsal_coach_a NOLOGIN;
CREATE ROLE pilsal_coach_b NOLOGIN;
CREATE ROLE pilsal_viewer_a NOLOGIN;
CREATE SCHEMA pilsal_rehearsal;
REVOKE ALL ON SCHEMA pilsal_rehearsal FROM PUBLIC;
GRANT USAGE ON SCHEMA pilsal_rehearsal TO pilsal_coach_a, pilsal_coach_b, pilsal_viewer_a;

CREATE TABLE pilsal_rehearsal.education_snapshots (
  dojo text PRIMARY KEY,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  document jsonb NOT NULL CHECK ((jsonb_typeof(document) = 'object' AND document->'version' = '1'::jsonb) IS TRUE)
);
ALTER TABLE pilsal_rehearsal.education_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE pilsal_rehearsal.education_snapshots FORCE ROW LEVEL SECURITY;
GRANT SELECT ON pilsal_rehearsal.education_snapshots TO pilsal_coach_a, pilsal_coach_b, pilsal_viewer_a;
GRANT INSERT, UPDATE (document, revision) ON pilsal_rehearsal.education_snapshots TO pilsal_coach_a, pilsal_coach_b;

CREATE POLICY read_dojo_a ON pilsal_rehearsal.education_snapshots
  FOR SELECT TO pilsal_coach_a, pilsal_viewer_a USING (dojo = 'dojo-a');
CREATE POLICY read_dojo_b ON pilsal_rehearsal.education_snapshots
  FOR SELECT TO pilsal_coach_b USING (dojo = 'dojo-b');
CREATE POLICY insert_dojo_a ON pilsal_rehearsal.education_snapshots
  FOR INSERT TO pilsal_coach_a WITH CHECK (dojo = 'dojo-a' AND revision = 1);
CREATE POLICY insert_dojo_b ON pilsal_rehearsal.education_snapshots
  FOR INSERT TO pilsal_coach_b WITH CHECK (dojo = 'dojo-b' AND revision = 1);
CREATE POLICY update_dojo_a ON pilsal_rehearsal.education_snapshots
  FOR UPDATE TO pilsal_coach_a USING (dojo = 'dojo-a') WITH CHECK (dojo = 'dojo-a');
CREATE POLICY update_dojo_b ON pilsal_rehearsal.education_snapshots
  FOR UPDATE TO pilsal_coach_b USING (dojo = 'dojo-b') WITH CHECK (dojo = 'dojo-b');
