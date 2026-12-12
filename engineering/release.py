"""Staging/production host helper. No credentials in arguments or logs."""
import argparse
import hashlib
import json
import re
import subprocess
import time
import urllib.error
import urllib.request
from pathlib import Path


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def request(url, origin=None):
    headers = {"Cache-Control": "no-cache"}
    if origin:
        headers.update({"Origin": origin, "Access-Control-Request-Method": "POST"})
    req = urllib.request.Request(url, headers=headers, method="OPTIONS" if origin else "GET")
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())
    try:
        with opener.open(req, timeout=5) as r:
            return r.status, r.headers, r.read(2_000_000)
    except urllib.error.HTTPError as error:
        return error.code, error.headers, b""


def healthy(api, ui, read=request):
    for path in ("/health", "/ready"):
        status, _, body = read(api + path)
        if status != 200 or json.loads(body) != {"ok": True}:
            return False
    status, headers, _ = read(api + "/api/login", ui)
    if (status != 204 or headers.get("Access-Control-Allow-Origin") != ui
            or headers.get("Access-Control-Allow-Credentials") != "true"):
        return False
    status, headers, _ = read(api + "/api/login", "https://foreign.invalid")
    return status == 403 and not headers.get("Access-Control-Allow-Origin")


def wait_for(check, seconds, count=3):
    deadline = time.monotonic() + seconds
    consecutive = 0
    while time.monotonic() < deadline:
        try:
            consecutive = consecutive + 1 if check() else 0
        except (OSError, ValueError):
            consecutive = 0
        if consecutive >= count:
            return True
        time.sleep(10)
    return False


def promote(candidate, previous, switch, verify):
    if candidate == previous or not verify():
        raise RuntimeError("Preflight failed")
    try:
        switch(candidate)
        if verify():
            return
    except (OSError, subprocess.SubprocessError):
        pass
    switch(previous)
    if not verify():
        raise RuntimeError("Rollback unhealthy, operator required")
    raise RuntimeError("Release failed, rollback verified")


def check_mounts(mounts, overlays):
    allowed = {"compose.knowledge.yaml": "/knowledge",
               "compose.knowledge-write.yaml": "/knowledge-write"}
    if set(mounts) != {allowed[o] for o in overlays}:
        raise RuntimeError("Mounts differ from approved Compose profile")


def backend(cfg, verify):
    import fcntl
    with open(".omega-release.lock", "a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        compose = ["docker", "compose", "-f", "compose.yaml"]
        for overlay in cfg.overlay:
            compose.extend(["-f", overlay])
        def command(args, data=None):
            return subprocess.run(args, input=data, text=True, capture_output=True,
                                  check=True, timeout=120).stdout.strip()
        def image_id(ref):
            if not re.fullmatch(r"ghcr\.io/karidiallo/jarvis-os@sha256:[a-f0-9]{64}", ref):
                raise ValueError("Invalid image digest")
            return command(["docker", "image", "inspect", "--format", "{{.Id}}", ref])
        old = image_id(cfg.previous)
        new = image_id(cfg.candidate)
        container = command(compose + ["ps", "-q", "jarvis"])
        if not container or new == old or command(["docker", "inspect", "--format", "{{.Image}}", container]) != old:
            raise RuntimeError("Unexpected running image")
        mounts = command(["docker", "inspect", "--format",
                          "{{range .Mounts}}{{println .Destination}}{{end}}", container])
        check_mounts(mounts.splitlines(), cfg.overlay)
        def apply(ref, args):
            override = json.dumps({"services": {"jarvis": {"image": ref}}})
            command(compose + ["-f", "-", *args], override)
        for ref in (cfg.previous, cfg.candidate):
            apply(ref, ["config", "--quiet"])
        def switch(ref):
            apply(ref, ["up", "-d", "--no-build", "--pull", "never", "--no-deps", "jarvis"])
            running = command(compose + ["ps", "-q", "jarvis"])
            if command(["docker", "inspect", "--format", "{{.Image}}", running]) != image_id(ref):
                raise OSError("Wrong image")
        promote(cfg.candidate, cfg.previous, switch, verify)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("mode", choices=["api", "ui", "backend"])
    parser.add_argument("--api", required=True)
    parser.add_argument("--ui", required=True)
    parser.add_argument("--html", type=Path)
    parser.add_argument("--candidate")
    parser.add_argument("--previous")
    parser.add_argument("--overlay", action="append", default=[],
                        choices=["compose.knowledge.yaml", "compose.knowledge-write.yaml"])
    parser.add_argument("--approved", action="store_true")
    cfg = parser.parse_args()
    if cfg.ui == cfg.api or not all(re.fullmatch(r"https://[a-z0-9.-]+", host) for host in (cfg.api, cfg.ui)):
        parser.error("Two distinct HTTPS origins required")
    def verify():
        return wait_for(lambda: healthy(cfg.api, cfg.ui), 120)
    if cfg.mode == "backend":
        if not (cfg.approved and cfg.candidate and cfg.previous):
            parser.error("Approval and both digests required")
        if cfg.overlay and cfg.overlay[0] != "compose.knowledge.yaml":
            parser.error("Missing knowledge overlay")
        backend(cfg, verify)
    elif cfg.mode == "ui":
        expected = hashlib.sha256(cfg.html.read_bytes()).digest()
        def matches():
            code, _, data = request(cfg.ui + "/")
            return code == 200 and hashlib.sha256(data).digest() == expected
        if not wait_for(matches, 300, 2):
            raise SystemExit("HTML mismatch")
    elif not verify():
        raise SystemExit("API unhealthy")


if __name__ == "__main__":
    main()
