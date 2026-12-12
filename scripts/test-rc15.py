"""Synthetic Memory Center interaction and streamed context receipts."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

html = (Path(__file__).resolve().parents[1]/'index.html').read_text(encoding='utf8')
html = html.replace("const allowed=local||location.origin==='https://admin.sitewarrior.eu';","const allowed=true;")
mock = r"""<script>
window.rows=[];
window.fetch=async (url,options={})=>{
 const path=new URL(url).pathname,p=JSON.parse(options.body||'{}');
 let out={};
 if(path==='/api/session')out={user:{id:'testid',username:'alpha',name:'Alpha'},assistantEnabled:true,snapshot:{revision:0,entries:{}}};
 if(path==='/api/spaces')out=[];
 if(path==='/api/snapshot')out={revision:p.revision+1};
 if(path==='/api/chat/stream')return new Response('data: {"type":"delta","text":"Understood."}\n\ndata: {"type":"sources","sources":["Private profile"]}\n\ndata: {"type":"done"}\n\n');
 if(path==='/api/memories'){
  if(options.method==='POST')rows.push({...p,id:1,status:'confirmed',version:'a'});
  out=rows;
 }
 if(path==='/api/memories/update')Object.assign(rows[0],p);
 if(path==='/api/memories/delete')rows.length=0;
 return new Response(JSON.stringify(out));
};
</script>"""
html=html.replace('<head>','<head>'+mock,1)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),headless=True)
    for width in (1440,390):
        page=browser.new_page(viewport={'width':width,'height':860},bypass_csp=True)
        page.set_default_timeout(10000)
        errors=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.on('dialog',lambda d:d.accept())
        page.set_content(html,wait_until='domcontentloaded')
        page.locator('#boot113').wait_for(state='detached',timeout=20000)
        page.evaluate('JarvisAssistantUI.openChat()')
        page.locator('#personalChat184 textarea').fill('Respond in English')
        page.locator('#personalChat184 .pc184-form button[type=submit]').click()
        page.get_by_text('Context included',exact=True).click()
        page.locator('.rc15-receipt').get_by_text('Private profile').wait_for()
        page.evaluate("JarvisContextUI.open('memory')")
        dialog=page.locator('#jarvisContext8')
        def click(label):
            dialog.get_by_role('button',name=label,exact=True).click()
        click('Review memory')
        assert page.evaluate('rows.length')==0
        click('Approve memory')
        click('Edit')
        dialog.locator('textarea').fill('Respond in Polish')
        click('Save memory')
        dialog.get_by_text('Respond in Polish',exact=True).wait_for()
        dialog.get_by_placeholder('Search memories').fill('missing')
        dialog.get_by_text('No matching entries.').wait_for()
        dialog.get_by_placeholder('Search memories').fill('')
        page.evaluate("JarvisContextUI.candidate('Respond in German',null)")
        dialog.get_by_text('Possible conflict',exact=False).wait_for()
        click('Review update')
        click('Approve update')
        dialog.get_by_text('Respond in German',exact=True).wait_for()
        assert page.evaluate('rows.length')==1
        dialog.get_by_label('Filter category').select_option('goals')
        dialog.get_by_text('No matching entries.').wait_for()
        dialog.get_by_label('Filter category').select_option('communication')
        page.evaluate("JarvisContextUI.candidate('Respond in Spanish',null)")
        click('Reject')
        click('Delete')
        dialog.get_by_text('No memories yet.',exact=False).wait_for()
        click('Close knowledge vault')
        page.locator('#personalChat184').get_by_role('button',name='Retry',exact=True).click()
        page.wait_for_function('!JarvisAssistantUI.isBusy()')
        page.evaluate("JarvisContextUI.open('memory')")
        dialog.get_by_text('No memories yet.',exact=False).wait_for()
        assert page.evaluate('rows.length')==0
        click('Close knowledge vault')
        def sidebar():
            if not page.locator('.pc184-history').is_visible():
                page.locator('#personalChat184 [data-pc=history]').click()
        sidebar()
        page.get_by_role('button',name='Review chat summary',exact=True).click()
        assert dialog.locator('textarea').input_value()=='Respond in English'
        click('Reject')
        click('Close knowledge vault')
        sidebar()
        page.locator('.ws14-section button').click()
        page.get_by_label('Project name',exact=True).fill('Orion')
        page.get_by_role('button',name='Create project',exact=True).click()
        sidebar()
        page.get_by_role('button',name='Project brief',exact=True).click()
        page.get_by_label('Objective',exact=True).fill('First light')
        page.get_by_role('button',name='Save project brief').click()
        assert page.evaluate("JSON.parse(JarvisPreviewStorage.getItem('jarvis-chat-projects-v1'))[0].objective")=='First light'
        assert not errors,errors
        print('PASS: RC15 review, approval, edit, search, conflict, rejection, deletion, context receipt',width)
        page.close()
    browser.close()
