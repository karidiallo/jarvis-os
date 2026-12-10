#!/usr/bin/env python3
"""Host-only, serial, owner-approved Google Drive text writes. No arbitrary commands."""
from contextlib import contextmanager
import configparser, fcntl, hashlib, json, os, re, socketserver, sqlite3, stat, subprocess, tempfile, time, unicodedata, uuid
from http.server import BaseHTTPRequestHandler
from pathlib import Path

MAX_BYTES = 120000
FOLDERS = {'00-Core', '01-Personal', '02-Business', '03-Finance', '10-Inbox'}
CONF = Path('/root/.config/rclone/jarvis-kari.conf')
STATE = Path('/var/lib/jarvis-knowledge-write')
SOCKET = Path('/run/jarvis-knowledge-write/bridge.sock')
MIRROR = Path('/srv/jarvis-knowledge/kari/current')

class Failure(Exception):
    def __init__(self, status, message):
        self.status, self.message = status, message
        super().__init__(message)

def require(condition, status, message):
    if not condition: raise Failure(status, message)

def safe_path(value):
    require(isinstance(value, str) and value == unicodedata.normalize('NFC', value) and len(value) <= 240, 400, 'Invalid document path')
    parts = value.split('/')
    require(len(parts) == 2 and parts[0] in FOLDERS and re.fullmatch(r'[\w][\w .()\-]{0,150}\.(md|txt)', parts[1], re.UNICODE | re.I) is not None, 400, 'Choose an existing knowledge folder and a simple .md or .txt filename')
    require(all(x == x.strip() and not x.startswith('.') and not any(unicodedata.category(c).startswith('C') for c in x) for x in parts), 400, 'Invalid document path')
    return value

def digest(data): return hashlib.sha256(data).hexdigest() if data is not None else None

def valid_text(data):
    require(isinstance(data, bytes) and 0 < len(data) <= MAX_BYTES, 400, 'Document must be 1–120000 bytes')
    try: text = data.decode('utf-8')
    except UnicodeError: raise Failure(400, 'Document must be valid UTF-8')
    require(text.strip('\ufeff \n\t\r') and '\0' not in text, 400, 'Empty or invalid document')
    return text

def encode(value):
    require(isinstance(value, str), 400, 'Text required')
    try: data = value.encode('utf-8')
    except UnicodeError: raise Failure(400, 'Invalid UTF-8')
    valid_text(data)
    return data

class Drive:
    def __init__(self, conf=CONF):
        st = conf.lstat()
        require(stat.S_ISREG(st.st_mode) and st.st_uid == 0 and stat.S_IMODE(st.st_mode) == 0o600, 503, 'Protected Drive configuration required')
        cfg = configparser.ConfigParser(interpolation=None); cfg.read(conf)
        ro, rw = cfg['jarvis-kari-drive'], cfg['jarvis-kari']
        require(ro.get('type') == rw.get('type') == 'drive' and ro.get('scope') == 'drive.readonly' and rw.get('scope') == 'drive', 503, 'Drive scopes are not configured')
        root = ro.get('root_folder_id', '')
        require(re.fullmatch(r'[A-Za-z0-9_-]{10,150}', root) is not None and not ro.get('team_drive') and not rw.get('team_drive'), 503, 'Explicit private root required')
        self.conf, self.root = conf, root
    @contextmanager
    def exclusive(self):
        # Coordinate with the existing mirror script so both rclone remotes
        # cannot refresh the shared credential file concurrently. No lock is
        # held when triggering the mirror service after a confirmed write.
        try: fd = os.open(MIRROR.parent/'.sync.lock', os.O_RDONLY | os.O_NOFOLLOW)
        except OSError: raise Failure(503, 'Mirror lock unavailable; run mirror synchronization first')
        try:
            st=os.fstat(fd)
            require(stat.S_ISREG(st.st_mode) and st.st_uid==0,503,'Unsafe mirror lock')
            try: fcntl.flock(fd,fcntl.LOCK_EX|fcntl.LOCK_NB)
            except BlockingIOError: raise Failure(503,'Mirror synchronization in progress; retry review shortly')
            yield
        finally: os.close(fd)
    def run(self, *args):
        # Fixed executable/flags; no shell, user supplied flags or token output.
        cmd = ['/usr/bin/rclone', '--config', str(self.conf), '--drive-root-folder-id', self.root, '--drive-skip-shortcuts', '--drive-skip-gdocs', '--retries', '1', '--low-level-retries', '1', '--contimeout', '5s', '--timeout', '8s', '--quiet', *args]
        try: out = subprocess.run(cmd, capture_output=True, timeout=12, check=True).stdout
        except (OSError, subprocess.SubprocessError): raise Failure(502, 'Drive operation failed; verify connection before retrying')
        require(len(out) <= 2_000_000, 502, 'Drive response exceeds limit')
        return out
    def ls(self, folder=''):
        raw = self.run('lsjson', 'jarvis-kari:' + folder)
        try: out = json.loads(raw)
        except ValueError: raise Failure(502, 'Invalid Drive listing')
        require(isinstance(out, list), 502, 'Invalid Drive listing')
        return out
    def find(self, folder, name):
        matches = [x for x in self.ls(folder) if str(x.get('Name','')).casefold() == name.casefold()]
        require(len(matches) <= 1, 409, 'Ambiguous duplicate Drive names')
        if matches: require(matches[0].get('Name') == name and isinstance(matches[0].get('ID'), str) and bool(matches[0]['ID']), 409, 'Drive name or identity conflict')
        return matches[0] if matches else None
    def read(self, path):
        folder, name = safe_path(path).split('/')
        parent = self.find('', folder)
        require(parent and parent.get('IsDir') is True, 404, 'Knowledge folder missing')
        file = self.find(folder, name)
        if not file: return None, None, parent['ID']
        require(file.get('IsDir') is False and 0 < file.get('Size', -1) <= MAX_BYTES, 409, 'Unsupported or oversized destination')
        raw = self.run('cat', 'jarvis-kari:' + path, '--head', str(MAX_BYTES + 1))
        valid_text(raw)
        require(len(raw) == file['Size'], 409, 'Document changed while reading')
        return raw, file['ID'], parent['ID']
    def write(self, path, data, create):
        safe_path(path); valid_text(data)
        with tempfile.TemporaryDirectory() as tmp:
            src = Path(tmp) / 'document'; src.write_bytes(data)
            self.run('copyto', str(src), 'jarvis-kari:' + path, '--ignore-times', '--no-traverse', *(['--immutable'] if create else []))
    def sync(self, path, expected):
        try:
            subprocess.run(['/usr/bin/systemctl', 'start', 'jarvis-knowledge-sync.service'], timeout=35, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            return digest((MIRROR / safe_path(path)).read_bytes()) == expected
        except (OSError, subprocess.SubprocessError): return False

class Engine:
    def __init__(self, db_path, drive, clock=time.time):
        self.drive, self.clock = drive, clock
        self.db = sqlite3.connect(db_path)
        self.db.row_factory = sqlite3.Row
        self.db.execute('PRAGMA journal_mode=WAL')
        self.db.execute('PRAGMA synchronous=FULL')
        self.db.execute('''CREATE TABLE IF NOT EXISTS operations (
            id TEXT PRIMARY KEY, path TEXT NOT NULL, operation TEXT NOT NULL, state TEXT NOT NULL,
            created INTEGER NOT NULL, finished INTEGER, before BLOB, after BLOB NOT NULL,
            file_id TEXT, parent_id TEXT NOT NULL, result_id TEXT, synced INTEGER, rollback_of TEXT)''')
        # A crash during a remote write has an unknown outcome. Never replay it.
        self.db.execute("UPDATE operations SET state='unknown',finished=? WHERE state='applying'", (int(self.clock()),)); self.db.commit()
    def row(self, id):
        require(isinstance(id, str) and re.fullmatch(r'[0-9a-f]{32}', id), 400, 'Invalid operation identifier')
        r = self.db.execute('SELECT * FROM operations WHERE id=?', (id,)).fetchone()
        require(r is not None, 404, 'Operation not found'); return r
    def expire(self):
        self.db.execute("UPDATE operations SET state='expired',finished=? WHERE state='pending' AND created<?", (int(self.clock()), int(self.clock())-600)); self.db.commit()
    def status(self, row, preview=False):
        out = {k: row[k] for k in ('id','path','operation','state','created','finished','rollback_of')}
        out.update(beforeHash=digest(row['before']), afterHash=digest(row['after']), synced=None if row['synced'] is None else bool(row['synced']))
        if preview: out.update(before=valid_text(row['before']) if row['before'] is not None else '', after=valid_text(row['after']))
        return out
    def propose(self, p):
        self.expire(); path = safe_path(p.get('path')); op = p.get('operation')
        require(isinstance(op, str) and op in ('create','append','replace','rollback'), 400, 'Unsupported operation')
        require(self.db.execute('SELECT count(*) FROM operations').fetchone()[0] < 500, 507, 'History capacity reached; administrator archival required')
        require(self.db.execute("SELECT count(*) FROM operations WHERE state='pending'").fetchone()[0] < 20, 429, 'Too many pending proposals')
        with self.drive.exclusive(): before, file_id, parent = self.drive.read(path)
        rollback_of = None
        if op == 'create':
            require(before is None, 409, 'Document already exists'); after = encode(p.get('content'))
        elif op == 'append':
            require(before is not None, 404, 'Document not found'); after = before + b'\n\n' + encode(p.get('content')) + b'\n'
        elif op == 'replace':
            require(before is not None, 404, 'Document not found'); old = encode(p.get('oldText')); new = encode(p.get('content'))
            start = before.find(old)
            require(start >= 0 and before.find(old, start+1) < 0, 409, 'Exact old text must occur once; refresh and review')
            after = before.replace(old, new, 1)
        else:
            prev = self.row(p.get('versionId'))
            require(prev['state'] == 'applied' and prev['path'] == path and prev['before'] is not None and before == prev['after'] and file_id == prev['result_id'], 409, 'Rollback requires the current unchanged version of a previous edit')
            after = prev['before']; rollback_of = prev['id']
        valid_text(after); require(before != after, 400, 'No changes proposed')
        id = uuid.uuid4().hex
        self.db.execute('INSERT INTO operations (id,path,operation,state,created,before,after,file_id,parent_id,rollback_of) VALUES (?,?,?,?,?,?,?,?,?,?)', (id,path,op,'pending',int(self.clock()),before,after,file_id,parent,rollback_of)); self.db.commit()
        return self.status(self.row(id), True)
    def finish(self, id, state, result_id=None, synced=None):
        self.db.execute('UPDATE operations SET state=?,finished=?,result_id=?,synced=? WHERE id=?', (state,int(self.clock()),result_id,synced,id)); self.db.commit()
    def decide(self, p, approve):
        self.expire(); r = self.row(p.get('id')); id = r['id']
        require(r['state'] == 'pending', 409, 'Proposal is not pending')
        if not approve:
            self.finish(id,'rejected'); return self.status(self.row(id))
        require(p.get('afterHash') == digest(r['after']), 409, 'Approval does not match preview')
        with self.drive.exclusive():
            before, file_id, parent = self.drive.read(r['path'])
            if before != r['before'] or file_id != r['file_id'] or parent != r['parent_id']:
                self.finish(id,'conflict'); raise Failure(409, 'Drive changed after preview; create a new proposal')
            self.db.execute("UPDATE operations SET state='applying' WHERE id=?", (id,)); self.db.commit()
            try:
                self.drive.write(r['path'], r['after'], before is None)
                after, result_id, result_parent = self.drive.read(r['path'])
                require(after == r['after'] and result_parent == parent and (file_id is None or result_id == file_id), 502, 'Unable to verify written version')
            except Exception:
                self.finish(id,'unknown'); raise Failure(502, 'Write outcome uncertain. Inspect Drive and history; do not retry blindly.')
        self.finish(id,'applied',result_id,False)
        try: synced = self.drive.sync(r['path'],digest(r['after']))
        except Exception: synced = False
        self.db.execute('UPDATE operations SET synced=? WHERE id=?', (int(synced),id)); self.db.commit()
        return self.status(self.row(id))
    def dispatch(self, action, p):
        if action == '/preview': return self.propose(p)
        if action == '/approve': return self.decide(p, True)
        if action == '/reject': return self.decide(p, False)
        if action == '/history':
            self.expire(); return {'items':[self.status(r) for r in self.db.execute('SELECT * FROM operations ORDER BY created DESC,rowid DESC LIMIT 100')]}
        if action == '/detail': return self.status(self.row(p.get('id')), True)
        raise Failure(404, 'Unknown operation')

class Handler(BaseHTTPRequestHandler):
    def setup(self):
        self.request.settimeout(8); super().setup()
    def log_message(self, *args): pass
    def do_POST(self):
        try:
            n = int(self.headers.get('Content-Length', '0'))
            require(0 < n <= 1500000 and self.headers.get('Content-Type') == 'application/json', 400, 'Invalid request')
            try: p = json.loads(self.rfile.read(n))
            except (ValueError, UnicodeError): raise Failure(400, 'Invalid JSON')
            require(isinstance(p, dict), 400, 'Invalid request')
            out = self.server.engine.dispatch(self.path,p); status = 200
        except Failure as e: out,status = {'error':e.message},e.status
        except Exception: out,status = {'error':'Knowledge bridge unavailable'},503
        raw = json.dumps(out,ensure_ascii=True).encode()
        try:
            self.send_response(status);self.send_header('Content-Type','application/json');self.send_header('Content-Length',str(len(raw)));self.end_headers();self.wfile.write(raw)
        except (BrokenPipeError, ConnectionResetError, TimeoutError): pass

def main():
    os.umask(0o077)
    require(os.getuid() == 0, 503, 'Host service must run as root')
    drive = Drive(); engine = Engine(STATE/'history.sqlite',drive)
    if SOCKET.exists():
        require(stat.S_ISSOCK(SOCKET.lstat().st_mode),503,'Unexpected socket path'); SOCKET.unlink()
    with socketserver.UnixStreamServer(str(SOCKET),Handler) as server:
        server.engine = engine
        os.chown(SOCKET,0,1000); os.chmod(SOCKET,0o660)
        server.serve_forever()

if __name__ == '__main__': main()
