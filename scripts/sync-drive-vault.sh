#!/usr/bin/env bash
# Optional host-side, one-way Google Drive mirror. Never give these credentials to Hermes.
set -euo pipefail
umask 077
base=/srv/jarvis-knowledge/kari
conf=/root/.config/rclone/jarvis-kari.conf
remote=jarvis-kari-drive:
[[ $(id -u) == 0 ]] || { echo 'Run as root on the VPS'; exit 1; }
[[ -f "$conf" && ! -L "$conf" && $(stat -c '%u' "$conf") == 0 && $(stat -c '%a' "$conf") =~ ^(600|400)$ ]] || { echo 'Missing protected rclone configuration'; exit 1; }
python3 - "$conf" <<'PY'
import configparser,sys
p=configparser.ConfigParser(interpolation=None);p.read(sys.argv[1])
s=p['jarvis-kari-drive'] if p.has_section('jarvis-kari-drive') else {}
if s.get('type')!='drive' or s.get('scope')!='drive.readonly' or not s.get('root_folder_id','').strip():
    raise SystemExit('Configure the named Google Drive remote with drive.readonly and an explicit root_folder_id.')
PY
[[ ! -L /srv/jarvis-knowledge && ! -L "$base" ]] || { echo 'Unsafe mirror path'; exit 1; }
install -d -m 0750 -o root -g 1000 "$base"
[[ ! -L "$base/current" && ! -L "$base/.previous" ]] || { echo 'Unexpected symlink in mirror'; exit 1; }
exec 9>"$base/.sync.lock"
flock -n 9 || { echo 'Mirror sync already running'; exit 0; }
stage=$(mktemp -d "$base/.incoming.XXXXXX")
trap 'if [[ -n ${stage:-} && -d "$stage" ]]; then rm -rf -- "$stage"; fi' EXIT
# A fresh staging tree means no writes to the remote, and no removal of a good mirror on network failure.
rclone --config "$conf" copy "$remote" "$stage" --drive-skip-gdocs --drive-skip-shortcuts --include '*.md' --include '*.txt' --max-size 120k --max-transfer 3M --cutoff-mode HARD --transfers 2 --checkers 4 --quiet
python3 - "$stage" "${1:-}" <<'PY'
from pathlib import Path
import sys
root=Path(sys.argv[1]);count=total=0
for p in root.rglob('*'):
    if p.is_symlink():raise SystemExit('Symlink rejected')
    if p.is_dir():continue
    name=p.relative_to(root).as_posix()
    if not p.is_file() or p.suffix.lower() not in ('.md','.txt') or any(x.startswith('.') for x in p.relative_to(root).parts):raise SystemExit('Unsupported mirror entry')
    if len(name)>240 or len(p.relative_to(root).parts)>10 or any(c in name for c in ':<>"|?*') or any(ord(c)<32 for c in name):raise SystemExit('Invalid mirror path')
    raw=p.read_bytes();text=raw.decode('utf-8-sig');count+=1;total+=len(raw)
    if not text.strip() or '\0' in text or len(raw)>120000:raise SystemExit('Invalid mirror text')
if count>100 or total>2000000:raise SystemExit('Mirror limits exceeded')
if not count and sys.argv[2]!='--allow-empty':raise SystemExit('Empty mirror refused; verify source or pass --allow-empty intentionally')
print(f'Validated {count} private documents ({total} bytes). No contents printed.')
PY
python3 /usr/local/sbin/jarvis-knowledge-timeline.py "$base/current" "$stage"
chown -R root:1000 "$stage"
find "$stage" -type d -exec chmod 0750 {} +
find "$stage" -type f -exec chmod 0640 {} +
# Only this script-owned mirror is rotated; the source Drive and uploaded DB vault are untouched.
rm -rf -- "$base/.previous"
if [[ -d "$base/current" ]]; then mv -- "$base/current" "$base/.previous"; fi
if ! mv -- "$stage" "$base/current"; then
  if [[ -d "$base/.previous" && ! -e "$base/current" ]]; then mv -- "$base/.previous" "$base/current"; fi
  exit 1
fi
stage=''
echo 'Private folder mirror updated. JARVIS reads the new files on the next request.'
