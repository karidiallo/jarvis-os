#!/usr/bin/env python3
"""Persist observed content changes across mirror refreshes; never infer event dates."""
import hashlib,json,sys,time
from pathlib import Path

def build(current,stage,now=None):
    now = int(time.time()*1000) if now is None else now
    try: prior = json.loads((current/'.timeline.json').read_text(encoding='utf-8'))['documents']
    except (OSError,ValueError,KeyError,TypeError): prior={}
    if not isinstance(prior,dict): prior={}
    result={}
    for p in sorted(stage.rglob('*')):
        if not p.is_file() or p.name.startswith('.'):continue
        rel=p.relative_to(stage).as_posix();raw=p.read_bytes();sha=hashlib.sha256(raw).hexdigest();updated=int(p.stat().st_mtime*1000)
        old=prior.get(rel,{});old=old if isinstance(old,dict) else {}
        row={'hash':sha,'sourceModifiedAt':updated,'firstObservedAt':old.get('firstObservedAt',now),'lastObservedChangeAt':old.get('lastObservedChangeAt'),'previousHash':old.get('previousHash'),'previousSourceModifiedAt':old.get('previousSourceModifiedAt')}
        if old.get('hash') and old['hash']!=sha:
            row.update(lastObservedChangeAt=now,previousHash=old['hash'],previousSourceModifiedAt=old.get('sourceModifiedAt'))
        elif not old.get('hash'):
            # Bootstrap only when a real previous mirror is present, never manufacture a historical change.
            previous=current/rel
            if previous.is_file() and not previous.is_symlink():
                prevhash=hashlib.sha256(previous.read_bytes()).hexdigest()
                if prevhash!=sha:row.update(lastObservedChangeAt=now,previousHash=prevhash,previousSourceModifiedAt=int(previous.stat().st_mtime*1000))
        result[rel]=row
    (stage/'.timeline.json').write_text(json.dumps({'observedAt':now,'documents':result},ensure_ascii=False),encoding='utf-8')
if __name__=='__main__':build(Path(sys.argv[1]),Path(sys.argv[2]))
