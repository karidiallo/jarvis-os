#!/usr/bin/env bash
# From the reviewed RC19.2 checkout on the Mac. Only Docker on the VPS runs voice.
set -euo pipefail
cd "$(dirname "$0")/.."
host=root@169.58.43.117
case "${1:-verify}" in
verify)
  ssh "$host" 'bash -s' <<'REMOTE'
set -eu -o pipefail
docker inspect --format '{{.Name}} {{.Config.Image}} {{.Image}} {{.State.Status}}' jarvis-{jarvis,realtime}-1
docker exec jarvis-jarvis-1 node -e 'console.log("Realtime configured:",!!process.env.JARVIS_REALTIME_URL)'
curl -fsS https://admin.sitewarrior.eu/ | sha256sum
curl -fsS https://api.sitewarrior.eu/health
echo
docker stats --no-stream --format '{{.Name}} {{.CPUPerc}} {{.MemUsage}}' jarvis-realtime-1 jarvis-jarvis-1 hermes-kari
docker exec jarvis-realtime-1 cat /sys/fs/cgroup/cpu.stat
docker logs --since 5m jarvis-jarvis-1 2>&1 | grep '^jarvis_chat_timing ' | tail -3 || true
REMOTE
  exit;;
deploy)
  # Transfer just the changed worker files, without any secrets, weights or dependencies.
  tar -cf - realtime/live.py realtime/pocket.py | ssh "$host" 'set -e
    stage=$(mktemp -d)
    cd "$stage"
    tar -xf - realtime/live.py realtime/pocket.py
    cd realtime
    echo "7167ee45c7a873027870a9aa9d5e95da8b41cf9eb78f8aeb25d4bbcc11b1c5fd  live.py
7d5c17f5a0ce644a1002b63779c33515c5d66459bb800ad705b07a9b989177cd  pocket.py" | sha256sum -c -
    test "$(docker inspect -f "{{.Image}}" jarvis-realtime-1)" = "$(docker image inspect -f "{{.Id}}" jarvis-realtime:rc19.1)"
    printf "FROM jarvis-realtime:rc19.1\nCOPY live.py pocket.py /app/\n" | docker build --network none --pull=false -t jarvis-realtime:rc19.2 -f - .'
  ;;
rollback) ;;
*) exit 2;;
esac
ssh "$host" bash -s -- "$1" <<'REMOTE'
set -euo pipefail
cd /opt/jarvis-rc13
export JARVIS_MODEL_DIR=/opt/jarvis-voice/models
dir=/opt/jarvis-rc19
echo "b76eb1797fe3574531158b6175fbf22dbfa6e9a649b81763c9507e5d03bd0706  $dir/compose.rc19.yaml" | sha256sum -c -
rc=(docker compose -p jarvis -f compose.yaml -f compose.knowledge.yaml -f compose.knowledge-write.yaml -f /opt/jarvis-rc17/compose.voice.yaml -f /opt/jarvis-rc17/compose.rc17.yaml -f /opt/jarvis-rc18/compose.rc18.yaml -f "$dir/compose.rc19.yaml")
up=(up -d --no-deps --no-build --wait --wait-timeout 120 realtime)
if [[ $1 == rollback ]]; then
  "${rc[@]}" "${up[@]}"
  exit
fi
printf 'services:\n  realtime:\n    image: jarvis-realtime:rc19.2\n' > "$dir/compose.rc192.yaml"
if ! "${rc[@]}" -f "$dir/compose.rc192.yaml" "${up[@]}" || ! curl -fsS https://api.sitewarrior.eu/health; then
  "${rc[@]}" "${up[@]}"
  exit 1
fi
REMOTE
