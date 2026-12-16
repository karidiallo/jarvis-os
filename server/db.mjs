import {DatabaseSync} from 'node:sqlite';
import {randomBytes,scryptSync,timingSafeEqual,createHash} from 'node:crypto';
import {mkdirSync} from 'node:fs';
import {dirname} from 'node:path';
const file=process.env.JARVIS_DB||new URL('../var/jarvis.sqlite',import.meta.url).pathname;if(!process.env.DATABASE_URL)mkdirSync(dirname(file),{recursive:true,mode:0o700});
const local=process.env.DATABASE_URL?null:new DatabaseSync(file);if(local)local.exec(`PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, username TEXT UNIQUE NOT NULL, name TEXT NOT NULL, salt TEXT NOT NULL, hash TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS storage(user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,key TEXT NOT NULL,value TEXT NOT NULL,PRIMARY KEY(user_id,key));
CREATE TABLE IF NOT EXISTS memories(id INTEGER PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,content TEXT NOT NULL,created INTEGER NOT NULL,UNIQUE(user_id,content));
CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,role TEXT NOT NULL,content TEXT NOT NULL,created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS spaces(id INTEGER PRIMARY KEY,name TEXT NOT NULL,owner_id TEXT NOT NULL REFERENCES users(id));
CREATE TABLE IF NOT EXISTS members(space_id INTEGER NOT NULL REFERENCES spaces(id),user_id TEXT NOT NULL REFERENCES users(id),role TEXT NOT NULL DEFAULT 'viewer' CHECK(role IN ('admin','editor','viewer')),PRIMARY KEY(space_id,user_id));
CREATE TABLE IF NOT EXISTS notes(id INTEGER PRIMARY KEY,space_id INTEGER NOT NULL REFERENCES spaces(id),author_id TEXT NOT NULL REFERENCES users(id),content TEXT NOT NULL,created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS ai_daily(user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, day TEXT NOT NULL, calls INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(user_id,day));
CREATE TABLE IF NOT EXISTS ai_usage(id INTEGER PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,day TEXT NOT NULL,provider TEXT NOT NULL,model TEXT NOT NULL,tier TEXT NOT NULL,input_tokens INTEGER NOT NULL,output_tokens INTEGER NOT NULL,created INTEGER NOT NULL);`);
// Database selection is server-only. PostgreSQL uses a private, non-API schema.
// Upgrade existing local development databases; hosted PostgreSQL is migrated explicitly.
if(local){
  if(!local.prepare('PRAGMA table_info(members)').all().some(c=>c.name==='role'))local.exec("ALTER TABLE members ADD COLUMN role TEXT NOT NULL DEFAULT 'viewer' CHECK(role IN ('admin','editor','viewer'))");
  local.exec(`CREATE TABLE IF NOT EXISTS space_records(
    space_id INTEGER NOT NULL REFERENCES spaces(id),id TEXT NOT NULL,
    kind TEXT NOT NULL CHECK(kind IN ('project','task','document','finance')),
    project_id TEXT,data TEXT NOT NULL,version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
    created BIGINT NOT NULL,updated BIGINT NOT NULL,PRIMARY KEY(space_id,id),
    FOREIGN KEY(space_id,project_id) REFERENCES space_records(space_id,id));
    CREATE INDEX IF NOT EXISTS space_records_kind_idx ON space_records(space_id,kind);`);
  local.exec(`CREATE TABLE IF NOT EXISTS workspace_config (
 space_id INTEGER PRIMARY KEY REFERENCES spaces(id),
 type TEXT NOT NULL CHECK(type IN ('business','ugc_travel')),
 version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
 updated INTEGER NOT NULL,
 updated_by TEXT NOT NULL REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS ugc_records (
 space_id INTEGER NOT NULL REFERENCES spaces(id),
 id TEXT NOT NULL,
 kind TEXT NOT NULL CHECK(kind IN ('property','contact','collaboration','activity','proposal','deliverable','stay')),
 property_id TEXT,
 collaboration_id TEXT,
 data TEXT NOT NULL,
 version INTEGER NOT NULL DEFAULT 1 CHECK(version>0),
 created INTEGER NOT NULL,
 updated INTEGER NOT NULL,
 created_by TEXT NOT NULL REFERENCES users(id),
 updated_by TEXT NOT NULL REFERENCES users(id),
 archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN (0,1)),
 PRIMARY KEY(space_id,id),
 FOREIGN KEY(space_id,property_id) REFERENCES ugc_records(space_id,id),
 FOREIGN KEY(space_id,collaboration_id) REFERENCES ugc_records(space_id,id)
);
CREATE INDEX IF NOT EXISTS ugc_records_kind_idx ON ugc_records(space_id,kind,updated,id);
CREATE INDEX IF NOT EXISTS ugc_records_property_idx ON ugc_records(space_id,property_id,kind);
CREATE INDEX IF NOT EXISTS ugc_records_collab_idx ON ugc_records(space_id,collaboration_id,kind);
CREATE TABLE IF NOT EXISTS ugc_task_links (
 space_id INTEGER NOT NULL,
 task_id TEXT NOT NULL,
 record_id TEXT NOT NULL,
 purpose TEXT NOT NULL CHECK(purpose IN ('follow_up','proposal','deliverable','stay','other')),
 PRIMARY KEY(space_id,task_id),
 FOREIGN KEY(space_id,task_id) REFERENCES space_records(space_id,id) ON DELETE CASCADE,
 FOREIGN KEY(space_id,record_id) REFERENCES ugc_records(space_id,id)
);
CREATE UNIQUE INDEX IF NOT EXISTS ugc_task_link_purpose_idx ON ugc_task_links(space_id,record_id,purpose);
CREATE TABLE IF NOT EXISTS ugc_receipts (
 space_id INTEGER NOT NULL REFERENCES spaces(id),
 actor_id TEXT NOT NULL REFERENCES users(id),
 request_id TEXT NOT NULL,
 request_hash TEXT NOT NULL,
 response TEXT NOT NULL,
 created INTEGER NOT NULL,
 PRIMARY KEY(space_id,actor_id,request_id)
);
`);
}
let pool;
if(process.env.DATABASE_URL){
  const {Pool}=await import('pg');
  const url=new URL(process.env.DATABASE_URL);
  for(const key of ['sslmode','sslcert','sslkey','sslrootcert'])url.searchParams.delete(key);
  pool=new Pool({connectionString:url.toString(),ssl:{rejectUnauthorized:true,...(process.env.DATABASE_CA_CERT?{ca:process.env.DATABASE_CA_CERT.replace(/\\n/g,'\n')}:{})},max:3,connectionTimeoutMillis:10000,idleTimeoutMillis:30000});
}
function postgresSQL(sql){
  let i=0;
  const ignore=sql.startsWith('INSERT OR IGNORE');
  sql=sql.replace('INSERT OR IGNORE','INSERT');
  sql=sql.replace(/\b(FROM|JOIN|INTO|UPDATE) (users|sessions|storage|memories|messages|spaces|members|notes|ai_daily|ai_usage|space_records|workspace_config|ugc_records|ugc_task_links|ugc_receipts)\b/g,'$1 jarvis_private.$2');
  sql=sql.replace(/\?/g,()=>'$'+(++i));
  if(ignore)sql+=' ON CONFLICT DO NOTHING';
  return sql;
}
// A single connection per PostgreSQL transaction. Serialize SQLite access so a
// second request cannot accidentally run inside a local transaction.
let queue=Promise.resolve();
function serialized(fn){const result=queue.then(fn);queue=result.catch(()=>{});return result;}
function adapter(conn,sqlite=false){return {prepare(sql){return {
  async get(...args){if(sqlite)return conn.prepare(sql).get(...args);return (await conn.query(postgresSQL(sql),args)).rows[0]},
  async all(...args){if(sqlite)return conn.prepare(sql).all(...args);return (await conn.query(postgresSQL(sql),args)).rows},
  async run(...args){if(sqlite)return conn.prepare(sql).run(...args);return conn.query(postgresSQL(sql),args)}
}}};}
const base=adapter(local||pool,!!local);
export const db={prepare(sql){const stmt=base.prepare(sql);return Object.fromEntries(['get','all','run'].map(k=>[k,(...args)=>local?serialized(()=>stmt[k](...args)):stmt[k](...args)]));}};
export const postgres=!!pool;
export async function transaction(fn){
  if(local)return serialized(async()=>{local.exec('BEGIN IMMEDIATE');try{const result=await fn(base);local.exec('COMMIT');return result;}catch(e){local.exec('ROLLBACK');throw e;}});
  const conn=await pool.connect();try{await conn.query('BEGIN');const result=await fn(adapter(conn));await conn.query('COMMIT');return result;}catch(e){await conn.query('ROLLBACK');throw e;}finally{conn.release();}
}
export async function closeDB(){if(pool)await pool.end();else local.close()}
export async function checkDB(){await db.prepare('SELECT id FROM users LIMIT 1').get();await db.prepare('SELECT role FROM members LIMIT 1').get();await db.prepare('SELECT id FROM space_records LIMIT 1').get();
  for(const name of ["workspace_config","ugc_records","ugc_task_links","ugc_receipts"])await db.prepare(`SELECT space_id FROM ${name} LIMIT 1`).get();
}
export const hashToken=t=>createHash('sha256').update(t).digest('hex');
export async function createUser(username,name,password){username=username.trim().toLowerCase();if(!/^[a-z0-9._-]{3,40}$/.test(username)||!name.trim()||name.length>80||password.length<12||password.length>256)throw Error('Use a valid username, name and a 12–256 character password.');const salt=randomBytes(16).toString('hex');await db.prepare('INSERT INTO users VALUES(?,?,?,?,?)').run(randomBytes(16).toString('hex'),username,name.trim(),salt,scryptSync(password,salt,64).toString('hex'));}
export async function authenticate(username,password){const u=await db.prepare('SELECT * FROM users WHERE username=?').get(username.toLowerCase());const candidate=scryptSync(password,u?.salt||'dummy-salt',64);return u&&timingSafeEqual(candidate,Buffer.from(u.hash,'hex'))?u:null;}
export async function newSession(uid){const token=randomBytes(32).toString('hex');await db.prepare('DELETE FROM sessions WHERE expires<?').run(Date.now());await db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hashToken(token),uid,Date.now()+86400000*7);return token;}
export async function sessionUser(token){return token&&await db.prepare('SELECT users.id,username,name FROM users JOIN sessions ON users.id=sessions.user_id WHERE token=? AND expires>?').get(hashToken(token),Date.now());}
export async function isMember(uid,sid){return !!await db.prepare('SELECT 1 FROM members WHERE space_id=? AND user_id=?').get(sid,uid);}

export async function claimAICall(uid,day,max){
  return !!await db.prepare('INSERT INTO ai_daily(user_id,day,calls) VALUES(?,?,1) ON CONFLICT(user_id,day) DO UPDATE SET calls=ai_daily.calls+1 WHERE ai_daily.calls<? RETURNING calls').get(uid,day,max);
}
export async function recordAIUsage(uid,day,meta){
  await db.prepare('INSERT INTO ai_usage(user_id,day,provider,model,tier,input_tokens,output_tokens,created) VALUES(?,?,?,?,?,?,?,?)').run(uid,day,meta.provider,meta.model,meta.tier,meta.inputTokens,meta.outputTokens,Date.now());
}
