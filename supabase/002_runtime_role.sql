-- Fresh installations ONLY. Existing Supabase role does not need changes.
-- Create jarvis_app securely using a private admin session and a unique password.
-- This file intentionally contains no password and assumes role exists.
BEGIN;
GRANT CONNECT ON DATABASE postgres TO jarvis_app;
GRANT USAGE ON SCHEMA jarvis_private TO jarvis_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA jarvis_private TO jarvis_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA jarvis_private TO jarvis_app;
COMMIT;
