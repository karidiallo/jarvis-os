#!/usr/bin/env python3
"""Rebuild the standalone HTML without changing inline execution order."""
import argparse, json
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument('--check', action='store_true', help='Verify generated index.html is current')
args = parser.parse_args()
html = (ROOT / 'src/index.template.html').read_bytes()
manifest = json.loads((ROOT / 'src/inline-manifest.json').read_text(encoding='utf-8'))
for entry in manifest:
    token = entry['token'].encode()
    if html.count(token) != 1:
        raise SystemExit(f'Expected exactly one placeholder: {entry["token"]}')
    html = html.replace(token, (ROOT / entry['path']).read_bytes(), 1)
output = ROOT / 'index.html'
if args.check:
    if not output.exists() or output.read_bytes() != html:
        raise SystemExit('index.html is stale; run python scripts/build.py')
    print('BUILD OK: index.html matches sources')
else:
    output.write_bytes(html)
    print('Built index.html')
