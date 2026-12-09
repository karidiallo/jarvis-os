from playwright.sync_api import sync_playwright
from pathlib import Path
import json, os
html=(Path(__file__).resolve().parents[1]/'index.html').read_text(encoding='utf-8')
# This is a test-only offline DOM harness. No requests to the actual domain.
html=html.replace("const allowed=local||location.origin==='https://admin.sitewarrior.eu';","const allowed=true;").replace("window.JarvisAssistantUI?.reset();location.reload();","window.JarvisAssistantUI?.reset();window.__testReload=true;")
mock=r'''<script>window.testState=__STATE__;window.fetch=async (url,options={})=>{const path=new URL(url).pathname, p=options.body?JSON.parse(options.body):{};let code=200,out={ok:true};if(path==='/api/login')testState.logged=true;else if(path==='/api/session'){if(!testState.logged){code=401;out={error:'Sign in required'}}else out={user:{id:'testid',username:'kari',name:'Kari'},assistantEnabled:true,snapshot:structuredClone(testState.snapshot)}}else if(path==='/api/snapshot'){if(p.revision!==testState.snapshot.revision)throw Error('stale revision');testState.snapshot={revision:p.revision+1,entries:p.entries};out={revision:testState.snapshot.revision}}else if(path==='/api/chat')out={content:'JARVIS MOCK ONLINE'};else if(path==='/api/logout')testState.logged=false;else{code=404;out={error:'Not found'}}return new Response(JSON.stringify(out),{status:code,headers:{'Content-Type':'application/json'}})};</script>'''
def with_mock(state):return html.replace('<head>','<head>'+mock.replace('__STATE__',json.dumps(state)),1)
errors=[]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 def page_for(state):
  page=b.new_page(viewport={'width':1440,'height':900});page.on('pageerror',lambda e: errors.append(str(e)));page.on('dialog',lambda d:d.accept());page.set_content(with_mock(state),wait_until='domcontentloaded');return page
 page=page_for({'logged':False,'snapshot':{'revision':0,'entries':{}}})
 page.locator('input[name=username]').fill('kari');page.locator('input[name=password]').fill('test-password-123');page.locator('#entryForm001 button').click()
 try:page.locator('#entry001').wait_for(state='hidden',timeout=8000)
 except:print('BOOT FAILURE:',errors,page.locator('#entryStatus001').inner_text());raise
 page.locator('#personalChatLaunch184').click();page.locator('#personalChat184 textarea').fill('Hello');page.locator('#personalChat184 button[type=submit]').click();page.get_by_text('JARVIS MOCK ONLINE',exact=True).wait_for(timeout=5000);page.locator('#personalChat184 [data-pc=voice]').click();page.locator('#personalVoice184').wait_for(state='visible');page.locator('#personalVoice184 [data-pv=close]').click();page.locator('#personalChat184 [data-pc=back]').click();page.evaluate('window.JarvisPreviewStorage.flush()');state=page.evaluate('window.testState');print('Saved keys:',list(state['snapshot']['entries']));page.close()
 page=page_for(state);page.locator('#entry001').wait_for(state='hidden',timeout=8000);page.locator('#personalChatLaunch184').click();page.get_by_text('JARVIS MOCK ONLINE',exact=True).wait_for(timeout=5000);page.locator('#personalChat184 [data-pc=back]').click();page.locator('#login105').click();page.locator('#accountLogout121').click();page.wait_for_timeout(800)
 assert page.evaluate('window.testState.logged===false && window.__testReload===true')
 state=page.evaluate('window.testState');page.close();page=page_for(state);page.locator('#entry001').wait_for(state='visible');assert not page.evaluate('!!window.JarvisAssistantUI')
 print('JS errors:',errors);assert not errors,errors
 print('PASS: offline DOM harness, login boot, chat, voice window, stored conversation hydration and account menu.');b.close()
