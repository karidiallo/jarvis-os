from playwright.sync_api import sync_playwright
from pathlib import Path
import json, os
html=(Path(__file__).resolve().parents[1]/'index.html').read_text(encoding='utf-8')
# This is a test-only offline DOM harness. No requests to the actual domain.
html=html.replace("const allowed=local||location.origin==='https://admin.sitewarrior.eu';","const allowed=true;").replace("window.JarvisAssistantUI?.reset();location.reload();","window.JarvisAssistantUI?.reset();window.__testReload=true;")
mock=r'''<script>window.testState=__STATE__;window.fetch=async (url,options={})=>{const path=new URL(url).pathname, p=options.body?JSON.parse(options.body):{};let code=200,out={ok:true};if(path==='/api/login'){if(p.password==='wrong'){code=401;out={error:'Invalid credentials'}}else testState.logged=true;}else if(path==='/api/session'){if(!testState.logged){code=401;out={error:'Sign in required'}}else out={user:{id:'testid',username:'kari',name:'Kari'},assistantEnabled:true,snapshot:structuredClone(testState.snapshot)}}else if(path==='/api/snapshot'){if(p.revision!==testState.snapshot.revision)throw Error('stale revision');testState.snapshot={revision:p.revision+1,entries:p.entries};out={revision:testState.snapshot.revision}}else if(path==='/api/spaces'){testState.spaces||=[];if(options.method==='POST'){let space={id:testState.spaces.length+1,name:p.name,role:'owner'};testState.spaces.push({space,members:[{username:'kari',name:'Kari',role:'owner'}],records:[],notes:[]});out={id:space.id};}else out=testState.spaces.map(x=>x.space);}else if(/^\/api\/spaces\/\d+$/.test(path))out=structuredClone(testState.spaces.find(x=>x.space.id===Number(path.split('/').pop())));else if(path==='/api/spaces/record'){let sp=testState.spaces.find(x=>x.space.id===p.id);let r={...p.data,id:p.recordId||String(sp.records.length+1),kind:p.kind,version:(p.version||0)+1};sp.records=sp.records.filter(x=>x.id!==r.id);sp.records.push(r);out={id:r.id,version:r.version};}else if(path==='/api/spaces/member'){let sp=testState.spaces.find(x=>x.space.id===p.id);sp.members=sp.members.filter(x=>x.username!==p.username);sp.members.push({username:p.username,name:p.username,role:p.role});}else if(path==='/api/spaces/member/remove'){let sp=testState.spaces.find(x=>x.space.id===p.id);sp.members=sp.members.filter(x=>x.username!==p.username);}else if(path==='/api/spaces/rename'){testState.spaces.find(x=>x.space.id===p.id).space.name=p.name;}else if(path==='/api/chat')out={content:'JARVIS MOCK ONLINE'};else if(path==='/api/logout')testState.logged=false;else{code=404;out={error:'Not found'}}return new Response(JSON.stringify(out),{status:code,headers:{'Content-Type':'application/json'}})};</script>'''
def with_mock(state):return html.replace('<head>','<head>'+mock.replace('__STATE__',json.dumps(state)),1)
errors=[]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 def page_for(state):
  page=b.new_page(bypass_csp=True,viewport={'width':1440,'height':900});page.set_default_timeout(7000);page.on('pageerror',lambda e: errors.append(str(e)));page.on('dialog',lambda d:d.accept());page.set_content(with_mock(state),wait_until='domcontentloaded');return page

 page=page_for({'logged':False,'snapshot':{'revision':0,'entries':{}}})
 page.locator('input[name=username]').fill('kari')
 for w,h in [(390,844),(820,1180),(1440,900)]:
  page.set_viewport_size({'width':w,'height':h});page.wait_for_timeout(300)
  assert page.locator('#entryCube6 #cube').is_visible()
  assert page.locator('#entryForm001 input[name=password]').is_visible()
  assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
  assert not page.evaluate('!!window.JarvisSession || !!window.JarvisAssistantUI')
  if w>720:
   assert page.locator('#entryCube6').bounding_box()['x']<page.locator('.entry-center001').bounding_box()['x']
  else:
   assert page.locator('#entryCube6').bounding_box()['y']<page.locator('.entry-center001').bounding_box()['y']
 page.locator('input[name=password]').fill('test-password-123');page.locator('#entryForm001 button').click()
 page.locator('#boot113').wait_for(state='detached',timeout=15000)
 assert page.locator('#field #cube').count()==1
 assert page.locator('#entry001').is_hidden()
 page.evaluate("JarvisDailyOS4.open('Today')")
 today=page.locator('[data-name=Today]')
 for title,repeat in [('Undated attention test','none'),('Daily attention test','everyday')]:
  today.locator('[data-os4=taskNew]').click();f=page.locator('#taskForm');f.locator('input[name=title]').fill(title)
  if repeat=='everyday':f.locator('[name=repeat5]').select_option('everyday')
  f.locator('button[type=submit]').click()
 page.evaluate("document.querySelectorAll('#windowLayer [data-window=close]').forEach(x=>x.click())")
 page.locator('#attention185').click();attention=page.locator('#attentionPage185')
 attention.get_by_text('Undated attention test',exact=True).wait_for();attention.get_by_text('Daily attention test',exact=True).wait_for();assert attention.locator('.attentionStats6 h2').all_inner_texts()==['1','1','0']
 attention.locator('[data-att-repeat6]').check();assert attention.locator('.attentionStats6 h2').all_inner_texts()==['1','0','0']
 attention.locator('#dailyForm185 input').fill('Another daily check');attention.locator('#dailyForm185 button').click();assert attention.locator('.attentionStats6 h2').all_inner_texts()==['1','1','0'];attention.locator('[data-daily185]').check();assert attention.locator('.attentionStats6 h2').all_inner_texts()==['1','0','0']
 attention.locator('[data-attention-close185]').click()
 page.evaluate("testState.spaces=[{space:{id:1,name:'SiteWarrior',role:'owner'},members:[{username:'kari',name:'Kari',role:'owner'}],records:[],notes:[]},{space:{id:2,name:'Private Studio',role:'owner'},members:[{username:'kari',name:'Kari',role:'owner'}],records:[],notes:[]}]")
 page.locator('[data-mode103=business]').click();shared=page.locator('#sharedSpace186');shared.locator('[data-sp=select][data-id="1"]').click();page.wait_for_function("JarvisBusinessDesktop5.active() && document.getElementById('sharedSpace186').hidden")
 assert page.locator('#field #cube').is_visible();assert page.locator('#sharedInfo5').get_by_text('SiteWarrior',exact=True).is_visible()
 page.locator('[data-shared-dock5=task]').click();shared.get_by_role('heading',name='SiteWarrior',exact=True).wait_for();page.wait_for_function("!document.getElementById('sharedSpace186').hasAttribute('aria-busy')");shared.locator('[data-sp=close]').click()
 page.locator('#sharedInfo5 [data-space-switch5]').click();shared.locator('[data-sp=select][data-id="2"]').click();page.wait_for_function("document.getElementById('sharedSpace186').hidden");assert page.locator('#sharedInfo5').get_by_text('Private Studio',exact=True).is_visible()
 page.locator('[data-mode103=personal]').click();assert not page.evaluate('JarvisBusinessDesktop5.active()')
 print('RC6 targeted PASS: responsive gate, auth handoff, undated task, recurrence count, multiple business workspaces. JS errors:',errors);assert not errors,errors
 b.close()
