-- Replace REPLACE_WITH_RANDOM_PASSWORD before running. Never commit the edited file.
-- Run once as the database administrator after 001_jarvis.sql.
BEGIN;
CREATE ROLE jarvis_app LOGIN PASSWORD 'REPLACE_WITH_RANDOM_PASSWORD' NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
GRANT CONNECT ON DATABASE postgres TO jarvis_app;
GRANT USAGE ON SCHEMA jarvis_private TO jarvis_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA jarvis_private TO jarvis_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA jarvis_private TO jarvis_app;
COMMIT;
