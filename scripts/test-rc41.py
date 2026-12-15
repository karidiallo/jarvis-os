"""Offline Sonoma integration against the native desktop and a synthetic account."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
html = (root / 'index.html').read_text(encoding='utf-8')
html = html.replace("const allowed=local||location.origin==='https://admin.sitewarrior.eu';", "const allowed=true;")
mock = """<script>
window.snapshot41={revision:0,entries:{}};
window.fetch=async (url,options={})=>{
 const path=new URL(url).pathname;
 if(path==='/api/session')return Response.json({user:{id:'testid',username:'tester',name:'Tester'},snapshot:structuredClone(snapshot41)});
 if(path==='/api/directory'){
  const p=JSON.parse(options.body);
  if(p.action==='set')window.opt41=p.discoverable;
  return Response.json({discoverable:!!window.opt41});
 }
 if(path==='/api/snapshot'){
  const p=JSON.parse(options.body);
  snapshot41={revision:p.revision+1,entries:p.entries};
  return Response.json({revision:snapshot41.revision});
 }
 return Response.json([]);
};
</script>"""
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'))
    page = browser.new_page(bypass_csp=True, viewport={'width':1366,'height':768}, offline=True)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.set_default_timeout(7000)
    page.set_content(html.replace('<head>', '<head>'+mock, 1), wait_until='domcontentloaded')
    page.wait_for_selector('#quick41 summary')
    print('Desktop ready (ms)', round(page.evaluate('performance.now()')))
    page.click('#quick41 summary')
    page.click('#quick41 button:first-child')
    page.fill('#dialog [name=title]', 'Review <img> proposal')
    page.click('#dialog button:text("Save task")')
    page.wait_for_selector('#next41 section button')
    assert not page.locator('#next41 img').count()
    page.click('#next41 section button')
    assert page.input_value('#dialog [name=title]') == 'Review <img> proposal'
    page.fill('#dialog [name=title]', 'Revised proposal')
    page.click('#dialog button:text("Save task")')
    page.wait_for_selector('#next41 section button:text("Revised proposal")')
    page.click('#next41 input')
    page.wait_for_selector('#next41 input', state='detached')
    page.wait_for_function("JSON.stringify(snapshot41.entries).includes('Revised proposal')")
    page.click('#next41>div button')
    page.click('.widget[data-name="Tasks"] [data-min111]')
    page.click('#categoryDock')
    page.click('.preview41:text("Restore Tasks")')
    page.wait_for_selector('.widget[data-name="Tasks"]')
    page.click('#themeBtn')
    page.wait_for_function("document.documentElement.dataset.theme==='dark'")
    page.click('#login105')
    page.check('#discover41')
    page.wait_for_function('window.opt41===true')
    page.click('#imageMenu41 summary')
    png = page.locator('.brand canvas').screenshot()
    page.set_input_files('#imageMenu41 input', {'name':'test.png','mimeType':'image/png','buffer':png})
    page.wait_for_selector('#login105 img',state='attached')
    page.click('#imageMenu41 button')
    page.wait_for_selector('#login105 img',state='detached')
    page.set_viewport_size({'width':390,'height':844})
    page.wait_for_selector('#next41', state='hidden')
    assert not errors, errors
    browser.close()
    print('RC41 native task lifecycle, restore, theme and mobile OK')
