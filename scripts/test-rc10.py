from playwright.sync_api import sync_playwright
from pathlib import Path
import json, os
html=(Path(__file__).resolve().parents[1]/'index.html').read_text(encoding='utf-8')
# This is a test-only offline DOM harness. No requests to the actual domain.
html=html.replace("const allowed=local||location.origin==='https://admin.sitewarrior.eu';","const allowed=true;").replace("window.JarvisAssistantUI?.reset();location.reload();","window.JarvisAssistantUI?.reset();window.__testReload=true;")
mock=r'''<script>window.testState=__STATE__;window.fetch=async (url,options={})=>{const path=new URL(url).pathname, p=options.body?JSON.parse(options.body):{};let code=200,out={ok:true};if(path==='/api/login'){if(p.password==='wrong'){code=401;out={error:'Invalid credentials'}}else testState.logged=true;}else if(path==='/api/session'){if(!testState.logged){code=401;out={error:'Sign in required'}}else out={user:{id:'testid',username:'kari',name:'Kari'},assistantEnabled:true,snapshot:structuredClone(testState.snapshot)}}else if(path==='/api/snapshot'){if(p.revision!==testState.snapshot.revision)throw Error('stale revision');testState.snapshot={revision:p.revision+1,entries:p.entries};out={revision:testState.snapshot.revision}}else if(path==='/api/spaces'){testState.spaces||=[];if(options.method==='POST'){let space={id:testState.spaces.length+1,name:p.name,role:'owner'};testState.spaces.push({space,members:[{username:'kari',name:'Kari',role:'owner'}],records:[],notes:[]});out={id:space.id};}else out=testState.spaces.map(x=>x.space);}else if(/^\/api\/spaces\/\d+$/.test(path))out=structuredClone(testState.spaces.find(x=>x.space.id===Number(path.split('/').pop())));else if(path==='/api/spaces/record'){let sp=testState.spaces.find(x=>x.space.id===p.id);let r={...p.data,id:p.recordId||String(sp.records.length+1),kind:p.kind,version:(p.version||0)+1};sp.records=sp.records.filter(x=>x.id!==r.id);sp.records.push(r);out={id:r.id,version:r.version};}else if(path==='/api/spaces/member'){let sp=testState.spaces.find(x=>x.space.id===p.id);sp.members=sp.members.filter(x=>x.username!==p.username);sp.members.push({username:p.username,name:p.username,role:p.role});}else if(path==='/api/spaces/member/remove'){let sp=testState.spaces.find(x=>x.space.id===p.id);sp.members=sp.members.filter(x=>x.username!==p.username);}else if(path==='/api/spaces/rename'){testState.spaces.find(x=>x.space.id===p.id).space.name=p.name;}else if(path==='/api/knowledge')out={revision:0,items:[],mirror:{enabled:false}};else if(path==='/api/memories')out=[];else if(path==='/api/chat')out={content:'JARVIS MOCK ONLINE'};else if(path==='/api/logout')testState.logged=false;else{code=404;out={error:'Not found'}}return new Response(JSON.stringify(out),{status:code,headers:{'Content-Type':'application/json'}})};</script>'''
def with_mock(state):return html.replace('<head>','<head>'+mock.replace('__STATE__',json.dumps(state)),1)
errors=[]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 def page_for(state):
  page=b.new_page(bypass_csp=True,viewport={'width':1440,'height':900});page.set_default_timeout(7000);page.on('pageerror',lambda e: errors.append(str(e)));page.on('dialog',lambda d:d.accept());page.set_content(with_mock(state),wait_until='domcontentloaded');return page

 page=page_for({'logged':True,'snapshot':{'revision':0,'entries':{}}})
 page.locator('#boot113').wait_for(state='detached',timeout=20000)
 # Real mobile priority fixture and navigation geometry, mock transport only.
 page.set_viewport_size({'width':390,'height':844})
 page.evaluate("JarvisRecordDraft.open({kind:'task',title:'RC10 priority fixture',priority:'p2',estimate:15,due:''})")
 page.locator('#taskForm button[type=submit]').click()
 page.locator('.priority93').wait_for(state='visible',timeout=15000)
 page.wait_for_timeout(500)
 for w,h in [(320,640),(390,844),(430,932),(720,390),(768,1024)]:
  page.set_viewport_size({'width':w,'height':h});page.wait_for_timeout(250)
  if w>760:continue
  note=page.locator('#field .fieldnote').bounding_box();brief=page.locator('.priority93').bounding_box();cube=page.locator('#cube').bounding_box();dock=page.locator('#dock').bounding_box()
  assert note['y']+note['height']<=brief['y']+1,(w,note,brief)
  assert brief['y']+brief['height']<=cube['y']+1,(w,brief,cube)
  buttons=page.locator('#dock>.mobileNav10');assert buttons.count()==5
  rows=[b.bounding_box() for b in buttons.all()];assert max(r['y'] for r in rows)-min(r['y'] for r in rows)<2,(w,rows)
  assert all(r['x']>=0 and r['x']+r['width']<=w+1 and r['y']+r['height']<=h+1 for r in rows),(w,rows)
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(200)
 page.screenshot(path='/tmp/rc10-home.png')
 page.locator('#dock>.mobileNav10').filter(has_text='Modules').click();page.locator('#sheetResults').wait_for(state='visible');page.locator('#sheetClose').click()
 page.locator('#dock>.mobileNav10').filter(has_text='Today').click();page.locator('#windowLayer .floating[data-name=Today]').wait_for(state='visible')
 page.locator('#dock>.mobileNav10').filter(has_text='Home').click()
 page.locator('#dock>.mobileNav10').filter(has_text='Chat').click();page.locator('#personalChat184').wait_for(state='visible');page.evaluate('JarvisAssistantUI.closeChat()')
 page.locator('#dock>.mobileNav10').filter(has_text='More').click();page.get_by_role('button',name='Daily briefing',exact=True).wait_for(state='visible');page.locator('#sheetClose').click()
 page.set_viewport_size({'width':1440,'height':900});page.wait_for_timeout(250);assert page.locator('#dock>.mobileNav10:visible').count()==0
 assert not errors,errors
 print('PASS: priority card, cube, one-row mobile navigation and desktop dock; mobile actions.')
 b.close()
