from build import ROOT, render
import shutil, subprocess, json, hashlib
assert render()==(ROOT/'index.html').read_text(encoding='utf-8'), 'Build drift: run scripts/build.py'
print('PASS: standalone HTML exactly matches source')
node=shutil.which('node')
if node:
    for p in sorted((ROOT/'src/js').glob('*.js')):
        subprocess.run([node,'--check',str(p)],check=True)
        print('PASS: JS syntax',p.name)
else:
    print('SKIP: optional Node.js syntax checks (not needed to run frontend)')
