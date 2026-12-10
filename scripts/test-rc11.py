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
 # Reproduce reported Today -> Chat transition, including reduced keyboard viewport.
 page.set_viewport_size({'width':390,'height':844})
 page.locator('#dock>.mobileNav10').filter(has_text='Today').click()
 page.locator('#windowLayer .floating[data-name=Today]').wait_for(state='visible')
 page.locator('#dock>.mobileNav10').filter(has_text='Chat').click()
 page.locator('#personalChat184').wait_for(state='visible')
 for selector in ['body>header','#stage','#dock']:
  assert not page.locator(selector).is_visible(),selector
 assert page.evaluate("document.activeElement!==document.querySelector('#personalChat184 textarea')")
 for width,height in [(320,640),(390,844),(390,420),(430,932)]:
  page.set_viewport_size({'width':width,'height':height});page.wait_for_timeout(150)
  for selector in ['.pc184-top','.pc184-form']:
   box=page.locator(selector).bounding_box();assert box and box['y']>=-1 and box['y']+box['height']<=height+1,(selector,box,height)
  assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
 page.locator('#personalChat184 textarea').focus()
 page.locator('[data-pc=back]').click()
 assert page.locator('#stage').is_visible() and page.locator('#dock').is_visible()
 assert page.locator('#windowLayer .floating[data-name=Today]').is_visible()
 page.set_viewport_size({'width':1440,'height':900});page.wait_for_timeout(200)
 page.evaluate('JarvisAssistantUI.openChat()');assert page.locator('#stage').is_visible()
 page.evaluate('JarvisAssistantUI.closeChat()')
 assert not errors,errors
 print('PASS: Today/chat isolation, reduced viewport, return to Today and desktop behavior.')
 b.close()
