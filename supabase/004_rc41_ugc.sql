CREATE TABLE IF NOT EXISTS jarvis_private.workspace_config (
 space_id INTEGER PRIMARY KEY REFERENCES jarvis_private.spaces(id),
 type TEXT NOT NULL CHECK(type IN ('business','ugc_travel')),
 version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
 updated BIGINT NOT NULL,
 updated_by TEXT NOT NULL REFERENCES jarvis_private.users(id)
);
CREATE TABLE IF NOT EXISTS jarvis_private.ugc_records (
 space_id INTEGER NOT NULL REFERENCES jarvis_private.spaces(id),
 id TEXT NOT NULL,
 kind TEXT NOT NULL CHECK(kind IN ('property','contact','collaboration','activity','proposal','deliverable','stay')),
 property_id TEXT,
 collaboration_id TEXT,
 data TEXT NOT NULL,
 version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
 created BIGINT NOT NULL,
 updated BIGINT NOT NULL,
 created_by TEXT NOT NULL REFERENCES jarvis_private.users(id),
 updated_by TEXT NOT NULL REFERENCES jarvis_private.users(id),
 archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN (0,1)),
 PRIMARY KEY(space_id,id),
 FOREIGN KEY(space_id,property_id) REFERENCES jarvis_private.ugc_records(space_id,id),
 FOREIGN KEY(space_id,collaboration_id) REFERENCES jarvis_private.ugc_records(space_id,id)
);
CREATE INDEX IF NOT EXISTS ugc_records_kind_idx ON jarvis_private.ugc_records(space_id,kind,updated,id);
CREATE INDEX IF NOT EXISTS ugc_records_property_idx ON jarvis_private.ugc_records(space_id,property_id,kind);
CREATE INDEX IF NOT EXISTS ugc_records_collab_idx ON jarvis_private.ugc_records(space_id,collaboration_id,kind);
CREATE TABLE IF NOT EXISTS jarvis_private.ugc_task_links (
 space_id INTEGER NOT NULL,
 task_id TEXT NOT NULL,
 record_id TEXT NOT NULL,
 purpose TEXT NOT NULL CHECK(purpose IN ('follow_up','proposal','deliverable','stay','other')),
 PRIMARY KEY(space_id,task_id),
 FOREIGN KEY(space_id,task_id) REFERENCES jarvis_private.space_records(space_id,id) ON DELETE CASCADE,
 FOREIGN KEY(space_id,record_id) REFERENCES jarvis_private.ugc_records(space_id,id)
);
CREATE UNIQUE INDEX IF NOT EXISTS ugc_task_link_purpose_idx ON jarvis_private.ugc_task_links(space_id,record_id,purpose);
CREATE TABLE IF NOT EXISTS jarvis_private.ugc_receipts (
 space_id INTEGER NOT NULL REFERENCES jarvis_private.spaces(id),
 actor_id TEXT NOT NULL REFERENCES jarvis_private.users(id),
 request_id TEXT NOT NULL,
 request_hash TEXT NOT NULL,
 response TEXT NOT NULL,
 created BIGINT NOT NULL,
 PRIMARY KEY(space_id,actor_id,request_id)
);
GRANT SELECT, INSERT, UPDATE ON jarvis_private.workspace_config, jarvis_private.ugc_records, jarvis_private.ugc_task_links, jarvis_private.ugc_receipts TO jarvis_app;
GRANT DELETE ON jarvis_private.ugc_task_links, jarvis_private.ugc_receipts TO jarvis_app;
