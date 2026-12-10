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
 # Test actual parser and editor; no write until Save.
 draft={'kind':'task','title':'RC9 fixture task','priority':'p3','estimate':15,'due':'','startDate':'','details':'Synthetic details','tags':'test','folder':'Fixture'}
 text='Draft ready.\n```jarvis-draft\n'+json.dumps(draft)+'\n```'
 parsed=page.evaluate('(s)=>JarvisContextUI.parseDraft(s)',text)
 assert parsed['draft']['estimate']==15
 page.evaluate('(d)=>JarvisContextUI.review(d)',parsed['draft']);f=page.locator('#taskForm')
 assert f.locator('[name=estimate]').input_value()=='15';assert f.locator('[name=estimate]').is_visible();assert f.locator('[name=due]').input_value()=='';assert f.locator('[name=priority]').input_value()=='p3'
 page.evaluate('JarvisPreviewStorage.flush()'); snap=page.evaluate('testState.snapshot.entries');assert not any('RC9 fixture task' in v for v in snap.values())
 f.locator('button[type=submit]').click();page.evaluate('JarvisPreviewStorage.flush()'); snap=page.evaluate('testState.snapshot.entries'); data=json.loads(snap['human-sargulis-v1'])['state'];t=next(t for t in data['tasks'] if t['title']=='RC9 fixture task');assert t['estimate']==15 and t['due']=='' and t['priority']=='p3' and t['tags']=='test'
 # General undated tasks surface in the attention page and in-app reminder.
 reminder=page.locator('.remind94');
 for _ in range(3):
  try:
   reminder.get_by_text('1 open task',exact=True).wait_for(timeout=7000);break
  except Exception:
   if reminder.locator('[data-dismiss94]').count():reminder.locator('[data-dismiss94]').click()
 assert reminder.get_by_text('1 open task',exact=True).is_visible()
 reminder.locator('[data-reminder94]').click();att=page.locator('#attentionPage185');att.get_by_text('RC9 fixture task',exact=True).wait_for();att.locator('#dailyForm185 input').fill('RC9 daily fixture');att.locator('#dailyForm185 button').click();assert att.locator('.attentionStats6 h2').all_inner_texts()==['1','1','0'];att.locator('[data-attention-close185]').click()
 # Compact width smoke tests; normal chat and Vault use mock API.
 for w,h in [(320,640),(390,844),(430,932),(760,960),(720,390),(1440,900)]:
  page.set_viewport_size({'width':w,'height':h});page.wait_for_timeout(150)
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),w
  if w<=760:
   for sel in ['body>header','#stage','#dock']:
    r=page.locator(sel).bounding_box();assert r['x']>=-1 and r['x']+r['width']<=w+1,(w,sel,r)
   assert page.locator('#stage').bounding_box()['y']>=page.locator('body>header').bounding_box()['height']-1
  page.evaluate('JarvisAssistantUI.openChat()');chat=page.locator('#personalChat184');assert chat.locator('.pc184-mode').is_visible();assert chat.locator('textarea').is_visible();assert chat.locator('[type=submit]').is_visible();r=chat.locator('[type=submit]').bounding_box();assert r['x']>=0 and r['x']+r['width']<=w+1 and r['y']+r['height']<=h+1,(w,r)
  page.evaluate('JarvisContextUI.open()');v=page.locator('#jarvisContext8');v.get_by_text('Private knowledge',exact=True).wait_for();r=v.bounding_box();assert r['x']>=-1 and r['x']+r['width']<=w+1,(w,r);v.locator('[data-jc8=close]').click();page.evaluate('JarvisAssistantUI.closeChat()')
 page.set_viewport_size({'width':390,'height':844});page.evaluate("JarvisDailyOS4.open('Today')");page.wait_for_timeout(300);r=page.locator('#windowLayer .floating[data-name=Today]').bounding_box();assert r['x']>=0 and r['x']+r['width']<=391,r
 page.screenshot(path='/tmp/rc9-mobile-tested.png')
 print('PASS: task draft estimate, review before write, snapshot persistence, undated task reminders, attention daily items, compact header/dashboard/chat/Vault across six viewport sizes. JS errors:',errors);assert not errors,errors
 b.close()
