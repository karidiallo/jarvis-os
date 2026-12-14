"""Business desktop to Revenue with an offline API."""
from pathlib import Path
from playwright.sync_api import sync_playwright

html=(Path(__file__).resolve().parents[1]/'index.html').read_text(encoding='utf-8')
html=html.replace("const allowed=local||location.origin==='https://admin.sitewarrior.eu';","const allowed=true;")
mock="""<script>
const space={id:1,name:'Test company',role:'owner'};
const revenue={linksEnabled:true,missionEnabled:true,leads:[],profileFields:[],jobs:[],sources:[{url:'https://example.com/'}],stages:['Discovered']};
window.fetch=async (url,options={})=>{
 const path=new URL(url).pathname;
 let out=[];
 if(path==='/api/session')out={team29:true,bridge27:true,executive28:true,user:{id:'testid',username:'kari',name:'Kari'},snapshot:{revision:0,entries:{}}};
 if(path==='/api/spaces/executive'){
  const p=JSON.parse(options.body);
  if(p.id!==1)throw Error('wrong company');
  if(p.action==='apply'&&p.draft.token==='review')out={project:'p1',tasks:['1','2','3']};
  else if(p.draft?.token==='setup'&&p.question==='Websites')out={summary:'Ready',rows:['Review <img>'],draft:{token:'review',plan:{}}};
  else out={summary:'What offer?',rows:[],draft:{token:'setup'}};
 }
 if(path==='/api/team'){
  const p=JSON.parse(options.body);
  if(p.space!==1)throw Error('wrong team scope');
  if(p.action==='preview')out={summary:'Review mission',rows:['SCOUT'],proposal:{signature:'demo'}};
  else if(p.action==='start'&&p.proposal.signature==='demo')out={summary:'Queued demo.',rows:[],run:'demo'};
  else if(p.action==='status')out={summary:'Completed',rows:['Title <img>'],artifact:{run:'demo',state:'completed'},runs:['demo']};
  else throw Error('unexpected team request');
 }
 if(path==='/api/bridge'){
  const p=JSON.parse(options.body);
  if(p.space!==1||!p.trace)throw Error('wrong bridge scope');
  out={trace:p.trace,summary:'Company tasks',rows:revenue.leads.map(l=>l.title)};
 }
 if(path==='/api/spaces')out=[space];
 if(path==='/api/spaces/1')out={space,records:[],notes:[],members:[{username:'kari',role:'owner'}],revenue};
 if(path==='/api/spaces/revenue'){
  const p=JSON.parse(options.body);
  if(p.action==='enqueue'&&p.id===1&&p.recordId==='demo'&&p.version===1){
   revenue.jobs=[{lead:'demo',run:'run-test',state:'completed',history:[],revision:1,result:{completed:2,durationMs:3}}];
   return Response.json({run:'run-test'});
  }
  if(p.action!=='sprint'||p.id!==1)throw Error('wrong scope');
  revenue.leads=[{id:'demo',version:1,url:'https://example.com/',due:'2020-01-01',title:'Test <img>',stage:'Discovered',owner:'kari',history:[],draft:'Draft'}];
  out={created:[{}],skipped:0};
 }
 return Response.json(out);
};
</script>"""
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True)
    page=browser.new_page(bypass_csp=True,viewport={'width':1280,'height':800})
    page.set_default_timeout(12000)
    page.set_content(html.replace('<head>','<head>'+mock,1),wait_until='domcontentloaded')
    page.locator('#boot113').wait_for(state='detached',timeout=20000)
    page.evaluate('JarvisSharedSpaces.open()')
    page.locator('[data-sp="select"][data-id="1"]').first.click()
    page.locator('#sharedSpace186').wait_for(state='hidden')
    page.evaluate("JarvisSharedSpaces.module('overview')")
    page.locator('#sharedSpace186[aria-busy=true]').wait_for(state='hidden')
    for question in ('Start setup','Websites'):
        page.locator('[data-space-form=brief] input').fill(question)
        page.locator('[data-space-form=brief] button').click()
        page.locator('#sharedSpace186[aria-busy=true]').wait_for(state='hidden')
    assert not page.locator('[data-answer] img').count()
    page.get_by_role('button',name='Approve and save plan').click()
    page.get_by_text('Saved project p1',exact=False).wait_for()
    page.locator('[data-space-form=brief] input').fill('Ask SCOUT to research: solar energy')
    page.locator('[data-space-form=brief] button').click()
    page.get_by_role('button',name='Approve and queue').click()
    page.get_by_text('Queued demo.',exact=False).wait_for()
    page.get_by_role('button',name='Refresh team status').click()
    page.get_by_text('Title <img>',exact=False).wait_for()
    assert not page.locator('[data-answer] img').count()
    page.locator('.sp31-nav [data-view="pipeline"]').click()
    page.locator('.rev20 summary').filter(has_text='Cash Sprint').click()
    page.locator('.rev20 [data-revenue-op="sprint"] button').click()
    page.locator('.rev20 summary').filter(has_text='Test <img>').wait_for()
    assert page.locator('.rev20 img').count()==0
    page.locator('.sp31-nav [data-view="profile"]').click()
    page.locator('.rev21 summary').click()
    page.locator('.rev21 input').fill('What is due?')
    page.locator('.rev21 form button').click()
    assert 'Test <img>' in page.locator('.rev21 [data-answer]').inner_text()
    assert page.locator('.rev21 [data-answer] img').count()==0
    page.locator('.sp31-nav [data-view="pipeline"]').click()
    page.locator('[data-pipeline] input').fill('other')
    assert page.locator('[data-lead]').is_hidden()
    page.locator('[data-pipeline] input').fill('test')
    page.locator('[data-lead] summary').first.click()
    page.locator('[data-run] summary').first.click()
    page.locator('[data-revenue-op="enqueue"] button').click()
    with page.expect_download() as report:
        page.locator('[data-sp="download-run"]').click()
    import json
    assert json.loads(report.value.path().read_bytes())['run']=='run-test'
    with page.expect_download() as downloaded:
        page.locator('[data-sp="eml"]').click()
    from email import message_from_bytes
    message=message_from_bytes(downloaded.value.path().read_bytes())
    assert message['X-Unsent']=='1' and message['To'] is None
    assert message.get_payload(decode=True)==b'Draft'
    assert page.locator('[data-revenue-op="mission"]').count()==1
    page.locator('[data-inbox] summary').click()
    page.locator('[data-inbox] textarea').fill('Please unsubscribe me')
    page.locator('[data-inbox] form button').click()
    assert 'Possible opt-out' in page.locator('[data-classification]').inner_text()
    page.once('dialog',lambda dialog:dialog.accept())
    page.locator('[data-sp="apply-reply"]').click()
    assert page.locator('[data-revenue-op="update"] [name="eligibility"]').input_value()=='Do not contact'
    page.locator('[data-sp="handoff"]').click()
    assert page.locator('[data-space-form="record"] input[name="title"]').input_value()=='Review · Test <img>'
    page.locator('.sp31-nav [data-view="pipeline"]').click()
    page.locator('[data-lead] summary').first.click()
    page.locator('[data-linked] summary').click()
    page.locator('[data-sp="payment"]').click()
    assert page.locator('[data-space-form="record"] [name="opportunityId"]').input_value()=='demo'
    assert page.locator('[data-space-form="record"] [name="amount"]').input_value()==''
    # RC31 layout and responsive navigation: exercise real controls, not hidden legacy tabs.
    shell=page.locator('#sharedSpace186')
    bounds=shell.bounding_box()
    assert bounds and bounds['width']>=1270 and bounds['height']>=790, bounds
    assert page.locator('.sp31-nav').is_visible()
    for module in ('overview','project','task','document','finance','members'):
        page.locator(f'.sp31-nav [data-tab="{module}"]').click()
        assert shell.get_attribute('data-module31')==module
    for view in ('companies','contacts','research','campaigns','profile','connections','pipeline'):
        page.locator(f'.sp31-nav [data-view="{view}"]').click()
        assert shell.get_attribute('data-module31')==view
    page.set_viewport_size({'width':390,'height':844})
    assert page.locator('.sp31-mobile-tabs').is_visible()
    assert not page.locator('.sp31-nav').is_visible()
    page.locator('.sp31-mobile-tabs [data-tab="task"]').click()
    assert shell.get_attribute('data-module31')=='task'
    page.locator('.sp31-mobile-tabs [data-tab="revenue"]').click()
    page.locator('.biz262-nav [data-view="contacts"]').click()
    assert shell.get_attribute('data-module31')=='contacts'
    browser.close()
    print('PASS: shared workspace navigation, scoped sprint and escaped result')
