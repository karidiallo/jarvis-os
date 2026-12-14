#!/usr/bin/env bash
# One private, disposable cluster on an isolated Linux runner. No migrations.
set -euo pipefail
unset PGHOST PGPORT PGUSER PGDATABASE PGSERVICE PGPASSWORD DATABASE_URL DATABASE_CA_CERT
pgbin=$(dirname "$(find /usr/lib/postgresql -name initdb -type f | sort -V | tail -1)")
test -x "$pgbin/initdb"
dir=$(mktemp -d)
port=$(python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1])')
trap '"$pgbin/pg_ctl" -D "$dir/db" -m fast -w stop' EXIT
"$pgbin/initdb" -D "$dir/db" --username=fixture --auth-local=trust --auth-host=scram-sha-256
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj /CN=localhost \
 -addext "subjectAltName=DNS:localhost,IP:127.0.0.1" -keyout "$dir/key.pem" -out "$dir/cert.pem"
chmod 600 "$dir/key.pem"
"$pgbin/pg_ctl" -D "$dir/db" -l "$dir/log" -w start \
 -o "-h 127.0.0.1 -k $dir -p $port -c ssl=on -c ssl_cert_file=$dir/cert.pem -c ssl_key_file=$dir/key.pem"
"$pgbin/psql" -X -v ON_ERROR_STOP=1 -h "$dir" -p "$port" -U fixture postgres <<'SQL'
CREATE DATABASE rc15_fixture;
\connect rc15_fixture
CREATE ROLE test_app LOGIN PASSWORD 'synthetic-only';
CREATE SCHEMA jarvis_private;
SET search_path=jarvis_private;
CREATE TABLE users(id text PRIMARY KEY, username text UNIQUE, name text, salt text, hash text);
CREATE TABLE memories(id serial PRIMARY KEY, user_id text REFERENCES users ON DELETE CASCADE,
 content text NOT NULL, created bigint NOT NULL, UNIQUE(user_id,content));
CREATE TABLE storage(user_id text REFERENCES users ON DELETE CASCADE, key text, value text NOT NULL, PRIMARY KEY(user_id,key));
CREATE TABLE spaces(id serial PRIMARY KEY,name text NOT NULL,owner_id text NOT NULL REFERENCES users(id));
CREATE TABLE members(space_id integer REFERENCES spaces(id),user_id text REFERENCES users(id),role text NOT NULL,PRIMARY KEY(space_id,user_id));
CREATE TABLE notes(id serial PRIMARY KEY,space_id integer REFERENCES spaces(id),author_id text REFERENCES users(id),content text,created bigint);
CREATE TABLE space_records(space_id integer REFERENCES spaces(id),id text,kind text NOT NULL CHECK(kind IN ('project','task','document','finance')),
 project_id text,data text NOT NULL,version integer NOT NULL CHECK(version>0),created bigint NOT NULL,updated bigint NOT NULL,
 PRIMARY KEY(space_id,id),FOREIGN KEY(space_id,project_id) REFERENCES space_records(space_id,id));
GRANT USAGE ON SCHEMA jarvis_private TO test_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA jarvis_private TO test_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA jarvis_private TO test_app;
SQL
RC15_TEST_PORT="$port" DATABASE_CA_CERT="$(cat "$dir/cert.pem")" node server/test-memory.mjs --postgres
