-- Additive migration for the existing dedicated Supabase database.
-- Run in SQL Editor as the database administrator before deploying RC.3.
-- No personal snapshots, existing notes, passwords or sessions are modified.
BEGIN;
SET LOCAL search_path TO jarvis_private;
ALTER TABLE members ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'viewer' CHECK(role IN ('admin','editor','viewer'));
CREATE TABLE IF NOT EXISTS space_records (
  space_id INTEGER NOT NULL REFERENCES spaces(id),
  id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('project','task','document','finance')),
  project_id TEXT,
  data TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
  created BIGINT NOT NULL,
  updated BIGINT NOT NULL,
  PRIMARY KEY(space_id,id),
  FOREIGN KEY(space_id,project_id) REFERENCES space_records(space_id,id)
);
CREATE INDEX IF NOT EXISTS members_user_space_idx ON members(user_id,space_id);
CREATE INDEX IF NOT EXISTS spaces_owner_idx ON spaces(owner_id);
CREATE INDEX IF NOT EXISTS space_records_kind_idx ON space_records(space_id,kind);
REVOKE ALL ON TABLE space_records FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE space_records TO jarvis_app;
COMMIT;
