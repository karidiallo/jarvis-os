"""Rebuild the self-contained HTML without Node.js or dependencies."""
from pathlib import Path
import json
ROOT=Path(__file__).resolve().parents[1]
def render():
    text=(ROOT/'src/index.template.html').read_text(encoding='utf-8')
    for block in json.loads((ROOT/'src/inline-manifest.json').read_text()):
        tag=block['tag']; marker=block['marker']
        assert text.count(marker)==1, marker
        content=(ROOT/block['path']).read_text(encoding='utf-8')
        text=text.replace(marker, '<'+tag+block['attributes']+'>'+content+'</'+tag+'>',1)
    return text
if __name__=='__main__':
    (ROOT/'index.html').write_text(render(),encoding='utf-8')
    print('Built index.html')
