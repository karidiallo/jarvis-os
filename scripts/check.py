#!/usr/bin/env python3
import subprocess, sys, shutil
from pathlib import Path
root = Path(__file__).resolve().parents[1]
subprocess.run([sys.executable, str(root/'scripts/build.py'), '--check'], check=True)
node = shutil.which('node')
if not node:
    raise SystemExit('Node.js required for JavaScript syntax checks')
for file in sorted((root/'src/js').glob('*.js')):
    subprocess.run([node, '--check', str(file)], check=True)
print('JS SYNTAX OK')
