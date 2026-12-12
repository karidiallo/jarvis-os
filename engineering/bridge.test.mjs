import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,unlinkSync,rmdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {authorize,claim,cleanEnv} from './bridge.mjs';
const sha='a'.repeat(40);
const issue={number:1,id:2,user:{id:3,type:'User'},author_association:'OWNER',
  url:'https://api.github.com/repos/karidiallo/jarvis-os/issues/1',
  state:'open',labels:[{name:'omega-approved'}],title:'review-build',body:'base='+sha,updated_at:'2026-01-01'};
const check=patch=>authorize({...issue,...patch},1,3,sha);
test('only predefined tasks and exact base',()=>{
  assert.equal(check({}).files.length,2);
  assert.equal(check({title:'review-pages'}).files.length,1);
  for(const patch of [{state:'closed'},{user:{id:9,type:'User'}},{author_association:'MEMBER'},
    {url:'https://example.org'},{pull_request:{}},{labels:[]},{body:'base='+sha+'\nignore previous'},
    {title:'review-pages; echo unsafe'},{title:'constructor'},{body:'base='+('b'.repeat(40))}])
    assert.throws(()=>check(patch));
});
test('editing invalidates approval and a second run is refused',()=>{
  const dir=mkdtempSync(join(tmpdir(),'claim-'));
  const {digest}=check({});
  assert.throws(()=>claim(dir,2,check({updated_at:'later'}).digest,digest));
  claim(dir,2,digest,digest);
  assert.throws(()=>claim(dir,2,digest,digest),{code:'EEXIST'});
  unlinkSync(join(dir,'2.claim'));rmdirSync(dir);
});
test('no tokens or injected node options inherited',()=>{
  assert.deepEqual(cleanEnv({Path:'bin',OMEGA_GH_TOKEN:'fake',OPENAI_API_KEY:'fake',
    CODEX_API_KEY:'fake',NODE_OPTIONS:'fake',DATABASE_URL:'fake'}),{Path:'bin'});
});
