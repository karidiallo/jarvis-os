#!/usr/bin/env bash
# Installs host-side code; does NOT enable the write bridge or change Docker.
# Run only on the existing JARVIS VPS, after a fresh backup and credential rotation.
set -euo pipefail
umask 077
[[ $(id -u) == 0 ]] || { echo 'Run as root'; exit 1; }
here=$(cd -- "$(dirname -- "$0")" && pwd)
conf=/root/.config/rclone/jarvis-kari.conf
base=/srv/jarvis-knowledge/kari
[[ -f "$conf" && ! -L "$conf" && $(stat -c '%u:%a' "$conf") == 0:600 ]] || { echo 'Protected rclone config required'; exit 1; }
[[ -f /usr/local/sbin/jarvis-sync-drive-vault && -d "$base/current" && -f "$base/.sync.lock" ]] || { echo 'Existing mirror required'; exit 1; }
[[ -x /usr/bin/rclone && -x /usr/bin/python3 ]] || { echo 'Expected host rclone and Python'; exit 1; }
if systemctl is-active --quiet jarvis-knowledge-write.service; then echo 'Stop existing write bridge before updating it'; exit 1; fi
backup=$(mktemp -d /root/jarvis-knowledge-rc13-backup.XXXXXX)
cp -p /usr/local/sbin/jarvis-sync-drive-vault "$backup/"
for path in /usr/local/sbin/jarvis-knowledge-write-bridge.py /usr/local/sbin/jarvis-knowledge-timeline.py /etc/systemd/system/jarvis-knowledge-write.service; do
  if [[ -f "$path" ]]; then cp -p "$path" "$backup/"; fi
done
was_timer=0
if systemctl is-active --quiet jarvis-knowledge-sync.timer; then was_timer=1; fi
ok=0
cleanup(){
  if [[ $ok == 0 ]]; then install -m 0750 "$backup/jarvis-sync-drive-vault" /usr/local/sbin/jarvis-sync-drive-vault; echo 'Original sync script restored. Review host service before continuing.'; fi
  if [[ $was_timer == 1 ]]; then systemctl start jarvis-knowledge-sync.timer; fi
}
trap cleanup EXIT
systemctl stop jarvis-knowledge-sync.timer
for ((i=0;i<300;i++)); do
  if ! systemctl is-active --quiet jarvis-knowledge-sync.service; then break; fi
  sleep 1
done
if systemctl is-active --quiet jarvis-knowledge-sync.service; then echo 'Existing synchronization still running'; exit 1; fi
bash -n "$here/sync-drive-vault.sh"
python3 "$here/test-knowledge-write.py"
install -o root -g root -m 0750 "$here/knowledge-timeline.py" /usr/local/sbin/jarvis-knowledge-timeline.py
install -o root -g root -m 0750 "$here/knowledge-write-bridge.py" /usr/local/sbin/jarvis-knowledge-write-bridge.py
install -o root -g root -m 0750 "$here/sync-drive-vault.sh" /usr/local/sbin/jarvis-sync-drive-vault
install -o root -g root -m 0644 "$here/jarvis-knowledge-write.service" /etc/systemd/system/jarvis-knowledge-write.service
systemctl daemon-reload
systemctl start jarvis-knowledge-sync.service
[[ -f "$base/current/.timeline.json" ]] || { echo 'Timeline verification failed'; exit 1; }
ok=1
printf 'Host code installed; timeline verified. Write bridge remains disabled. Backup: %s\n' "$backup"
