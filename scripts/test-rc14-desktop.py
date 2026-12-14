"""Offline real DOM test of chat-driven review, explicit approval and history on mobile."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
root=Path(__file__).resolve().parents[1]
html=(root/'index.html').read_text(encoding='utf-8').replace("const allowed=local||location.origin==='https://admin.sitewarrior.eu';","const allowed=true;")
mock=r'''<script>
window.testState={snapshot:{revision:0,entries:{}},calls:[],applied:0,record:null};
window.fetch=async (url,options={})=>{const path=new URL(url).pathname,p=options.body?JSON.parse(options.body):{},s=testState;let code=200,out={ok:true};
if(path==='/api/session')out={user:{id:'testid',username:'kari',name:'Kari'},assistantEnabled:true,bridge27:true,executive28:true,team29:true,knowledgeWriteEnabled:true,snapshot:structuredClone(s.snapshot)};
else if(path==='/api/initiative'&&p.action==='agenda')out={day:'2026-12-14',zone:'UTC',open:2,due:1,dueMinutes:15,blocked:1,ready:[{title:'Write <img>',priority:'p1',estimate:15}],focus:null,gap:5,meetings:[{time:'10:00',title:'Review'}]};
else if(path==='/api/snapshot'){s.snapshot={revision:p.revision+1,entries:p.entries};out={revision:s.snapshot.revision};}
else if(path==='/api/spaces'||path==='/api/memories')out=[];
else if(path==='/api/knowledge')out={revision:0,items:[],mirror:{enabled:true,available:true}};
else if(path==='/api/chat/stream'){const draft={kind:'drive_document',operation:'create',path:'10-Inbox/RC13-Test.md',content:'# RC13\nALPHA'};const text='I prepared a document for your review.\n\n'+String.fromCharCode(96,96,96)+'jarvis-draft\n'+JSON.stringify(draft)+'\n'+String.fromCharCode(96,96,96);return new Response('data: '+JSON.stringify({type:'delta',text})+'\n\ndata: {"type":"done"}\n\n',{status:200,headers:{'Content-Type':'text/event-stream'}});}
else if(path.startsWith('/api/knowledge-actions/')){s.calls.push([path,p]);if(path.endsWith('/preview')){s.record={id:'a'.repeat(32),path:p.path,operation:p.operation,state:'pending',created:Date.now()/1000,before:'',after:p.content,afterHash:'hash-alpha'};out=structuredClone(s.record);}else if(path.endsWith('/approve')){if(p.id!==s.record.id||p.afterHash!==s.record.afterHash){code=409;out={error:'Hash mismatch'};}else{s.record.state='applied';s.record.synced=true;s.applied++;out={id:p.id,state:'applied',synced:true};}}else if(path.endsWith('/reject')){s.record.state='rejected';out={id:p.id,state:'rejected'};}else if(path.endsWith('/history'))out={items:s.record?[structuredClone(s.record)]:[]};else if(path.endsWith('/detail'))out=structuredClone(s.record);}
else {code=404;out={error:'Not found'};}return new Response(JSON.stringify(out),{status:code,headers:{'Content-Type':'application/json'}});};
</script>'''
html=html.replace('<head>','<head>'+mock,1)
errors=[]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 page=b.new_page(bypass_csp=True,viewport={'width':1440,'height':920},screen={'width':1440,'height':920})
 page.on('pageerror',lambda e: errors.append(str(e)));page.set_default_timeout(12000)
 page.set_content(html,wait_until='domcontentloaded');page.locator('#boot113').wait_for(state='detached',timeout=20000)
 page.evaluate('JarvisAssistantUI.openChat()');page.locator('#personalChat184').wait_for(state='visible')
 page.locator('#personalChat184 textarea').fill('Create a test document');page.locator('#personalChat184 .pc184-form button[type=submit]').click()
 page.get_by_role('button',name='Review document',exact=True).wait_for(state='visible')
 assert page.evaluate('testState.calls.length')==0
 page.get_by_role('button',name='Review document',exact=True).click();page.locator('#jarvisContext8[open]').wait_for(state='visible')
 dialog=page.locator('#jarvisContext8');approve=dialog.get_by_role('button',name='Approve & write',exact=True);approve.wait_for(state='visible')
 assert dialog.evaluate("el=>el.open&&!el.matches(':modal')&&el.classList.contains('ws14-docked')")
 assert not page.locator('.pc184-history').is_visible()
 assert page.locator('#personalChat184 textarea').is_enabled()
 assert dialog.locator('.ws14-paper').inner_text().strip()=='RC13\nALPHA' or 'ALPHA' in dialog.locator('.ws14-paper').inner_text()
 dialog.get_by_role('button',name='Markdown',exact=True).click()
 assert dialog.get_by_label('Proposed / resulting content').input_value()=='# RC13\nALPHA'
 dialog.get_by_role('button',name='Changes',exact=True).click()
 assert 'ALPHA' in dialog.locator('.ws14-add').last.inner_text()
 dialog.get_by_role('button',name='Preview',exact=True).click()
 assert page.evaluate('testState.calls.map(x=>x[0])')==['/api/knowledge-actions/preview'] and page.evaluate('testState.applied')==0
 approve.click();dialog.get_by_text('Saved and verified on Google Drive. Knowledge refreshed.',exact=True).wait_for(state='visible')
 assert page.evaluate('testState.applied')==1
 assert page.evaluate('testState.calls[1][1]')=={'id':'a'*32,'afterHash':'hash-alpha'}
 assert not approve.is_visible();dialog.get_by_role('button',name='History',exact=True).click();dialog.get_by_text('Google Drive change history',exact=True).wait_for(state='visible')
 assert dialog.get_by_text('10-Inbox/RC13-Test.md',exact=True).is_visible()
 dialog.get_by_role('button',name='Review',exact=True).click();dialog.locator('.ws14-paper').wait_for(state='visible');assert not approve.is_visible()
 dialog.get_by_role('button',name='Close knowledge vault').click()
 if not page.locator('.pc184-history').is_visible():page.locator('#personalChat184 [data-pc=history]').click()
 page.locator('.ws14-section button').click()
 page.get_by_label('Project name',exact=True).fill('SiteWarrior')
 page.get_by_role('button',name='Create project',exact=True).click()
 assert page.locator('.ws14-project').filter(has_text='SiteWarrior').count()==1
 page.wait_for_timeout(1000)
 assert 'SiteWarrior' in page.evaluate("testState.snapshot.entries['jarvis-chat-projects-v1']")
 row=page.locator('.ws14-chat').filter(has_text='Create a test document')
 row.locator('summary').click()
 row.get_by_label('Move conversation to project').select_option(label='SiteWarrior')
 project=page.locator('.ws14-project').filter(has_text='SiteWarrior').locator('button').first
 assert project.get_attribute('aria-expanded')=='true'
 project.click(); assert project.get_attribute('aria-expanded')=='false'
 project.click(); assert project.get_attribute('aria-expanded')=='true'
 assert page.locator('.ws14-chat').filter(has_text='Create a test document').count()==1
 nested=page.locator('.ws141-group').filter(has_text='SiteWarrior').locator('.ws141-children .ws14-chat').filter(has_text='Create a test document')
 assert nested.count()==1
 project.click(); nested.wait_for(state='hidden'); assert project.get_attribute('aria-expanded')=='false'
 project.click(); nested.wait_for(state='visible'); assert project.get_attribute('aria-expanded')=='true'
 for i in range(5):
  page.locator('.ws141-new').click()
  page.locator('#personalChat184 .pc184-form textarea').fill(f'Unassigned test {i}')
  page.locator('#personalChat184 .pc184-form button[type=submit]').click()
  page.get_by_role('button',name='Review document',exact=True).wait_for(state='visible')
 recent=page.locator('.ws141-tree > .ws14-chat')
 assert recent.count()==3
 assert 'Unassigned test 4' in recent.first.inner_text()
 assert not any('Create a test document' in t for t in recent.all_inner_texts())
 page.get_by_role('button',name='Show all 5 chats',exact=True).click()
 assert recent.count()==5
 page.get_by_role('button',name='Show less',exact=True).click()
 assert recent.count()==3
 search=page.get_by_role('searchbox',name='Search conversations')
 search.fill('Unassigned test 0'); assert recent.count()==1 and 'Unassigned test 0' in recent.first.inner_text()
 search.fill('Create a test document'); assert recent.count()==0 and nested.is_visible()
 search.fill(''); assert recent.count()==3
 assert page.locator('.ws141-group').filter(has_text='SiteWarrior').locator('.ws14-project').count()==1
 if os.environ.get('RC141_SCREENSHOT'):page.screenshot(path=os.environ['RC141_SCREENSHOT'],animations='disabled')
 page.wait_for_timeout(800)
 assert any(x.get('projectId') for x in __import__('json').loads(page.evaluate("testState.snapshot.entries['jarvis-assistant-history-v1']")) if x.get('messages'))
 with page.expect_file_chooser() as picker:
  page.get_by_role('button',name='Open local artifact',exact=True).click()
 picker.value.set_files({'name':'test.csv','mimeType':'text/csv','buffer':b'Name,Revenue\nBeta,20\nAlpha,10'})
 dialog.locator('.ws14-csv table').wait_for(state='visible')
 dialog.locator('.ws14-csv').get_by_role('button',name='Revenue',exact=True).click()
 assert dialog.locator('.ws14-csv tbody tr').first.inner_text().startswith('Alpha')
 page.locator('#personalChat184 .pc184-form textarea').fill('/today')
 page.locator('#personalChat184 .pc184-form button[type=submit]').click()
 briefing=page.locator('#brief26')
 briefing.get_by_role('button',name='Tasks',exact=True).click()
 assert 'Write <img>' in briefing.inner_text() and briefing.locator('img').count()==0
 briefing.get_by_role('button',name='Meetings',exact=True).click()
 assert '10:00' in briefing.inner_text()
 briefing.get_by_role('button',name='Close briefing').click()
 for question,expected in [('Start my timer.','personal timer is running'),('How long have I been working?','running at'),('Stop my timer.','Timer stopped at')]:
  page.locator('#personalChat184 .pc184-form textarea').fill(question)
  page.locator('#personalChat184 .pc184-form button[type=submit]').click()
  page.locator('#personalChat184').get_by_text(expected,exact=False).last.wait_for(timeout=5000)
 page.locator('#personalChat184 .pc184-form textarea').fill('/plan Buy paper; urgent call today 15 min')
 page.locator('#personalChat184 .pc184-form button[type=submit]').click()
 plan=page.locator('.pc-plan23 li')
 plan.first.wait_for()
 assert plan.count()==2 and 'urgent call' in plan.first.inner_text()
 plan.first.locator('button').click()
 page.locator('#taskForm').wait_for(state='visible')
 page.locator('#taskForm button[type=submit]').click()
 page.wait_for_function("""() => JSON.parse(testState.snapshot.entries['human-sargulis-v1']||'{}').state?.tasks?.some(t=>t.title==='urgent call today 15 min')""")
 page.evaluate('JarvisAssistantUI.openChat()')
 page.locator('#personalChat184 .pc184-form textarea').fill('Create a task to review the agenda')
 page.locator('#personalChat184 .pc184-form button[type=submit]').click()
 page.locator('.pc-plan23 li').filter(has_text='review the agenda').wait_for()
 def ask28(question):
  page.locator('#personalChat184 .pc184-form textarea').fill(question)
  page.locator('#personalChat184 .pc184-form button[type=submit]').click()
 ask28('Working hours 11:00 to 16:00')
 page.get_by_role('button',name='Apply plan',exact=True).click()
 page.wait_for_function("""() => JSON.parse(testState.snapshot.entries['human-sargulis-v1']).state.dailyOS4?.planning29?.all?.start===660""")
 ask28('Plan tomorrow')
 apply=page.get_by_role('button',name='Apply plan',exact=True)
 apply.wait_for()
 page.locator('#personalChat184 details[open]').filter(has_text='11:00–11:15').last.wait_for()
 ask28('Move the first block to 09:00')
 page.get_by_text('That slot is unavailable.',exact=False).last.wait_for()
 ask28('Move the first block to 14:30')
 page.locator('#personalChat184 details[open]').filter(has_text='14:30').last.wait_for()
 apply.click()
 page.wait_for_function("""() => JSON.parse(testState.snapshot.entries['human-sargulis-v1']).state.tasks.some(t=>Object.values(t.blocks16||{}).includes('14:30'))""")
 ask28('Move saved block 1 to 15:30')
 apply.click()
 page.wait_for_function("""() => JSON.parse(testState.snapshot.entries['human-sargulis-v1']).state.tasks.some(t=>JSON.stringify(Object.values(t.blocks16||{}))==='["15:30"]')""")
 ask28('Release saved block 1')
 apply.click()
 page.wait_for_function("""() => JSON.parse(testState.snapshot.entries['human-sargulis-v1']).state.tasks.some(t=>t.title==='urgent call today 15 min'&&!Object.keys(t.blocks16||{}).length)""")
 print('PASS RC28 reviewed block moved and persisted in Today')
 assert not errors,errors
 print('PASS: desktop split workspace and chat draft rendering, zero writes before approval, full preview, hash-bound approval, confirmed result, audit history.')
 b.close()
