#!/usr/bin/env python3
"""Import only curated profile and two project facts from the user's installed seed.
No network calls, no private text printed, no source files copied into the repo.
"""
import argparse, base64, json, os, re, tempfile
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('seed',type=Path);p.add_argument('env',type=Path);p.add_argument('--owner',required=True);p.add_argument('--timezone',default='Europe/Warsaw');a=p.parse_args()
if not re.fullmatch(r'[a-z0-9._-]{3,40}',a.owner):raise SystemExit('Invalid owner')
raw=a.env.read_text();match=re.findall(r'^HERMES_OWNER_USERNAME=(.*)$',raw,re.M)
if match!=[a.owner]:raise SystemExit('Owner mismatch; no changes made')
profile=(a.seed/'memories/USER.md').read_text().strip()
reference=(a.seed/'skills/jarvis-executive-os/references/KARI-PERSONAL-CONTEXT.md').read_text()
projects='\n'.join(line for line in reference.splitlines() if line.startswith(('- SiteWarrior:', '- JARVIS OS (also SARGULIS):')))
if not profile or len(profile)>6000 or len(projects.splitlines())!=2 or len(projects)>3000:raise SystemExit('Unexpected source structure; no changes made')
encoded=base64.b64encode(json.dumps(dict(profile=profile,projects=projects,timezone=a.timezone),ensure_ascii=False).encode()).decode()
if len(encoded)>16000:raise SystemExit('Profile too large')
raw=re.sub(r'^JARVIS_CONTEXT_(?:OWNER|PROFILE_B64)=.*\n?', '',raw,flags=re.M).rstrip()+'\nJARVIS_CONTEXT_OWNER='+a.owner+'\nJARVIS_CONTEXT_PROFILE_B64='+encoded+'\n'
fd,path=tempfile.mkstemp(prefix='.env.context-',dir=a.env.parent)
try:
    with os.fdopen(fd,'w') as f:f.write(raw)
    os.chmod(path,0o600);os.replace(path,a.env)
finally:
    if os.path.exists(path):os.unlink(path)
print('Private owner profile imported. Values not displayed.')
