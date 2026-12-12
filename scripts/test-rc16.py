"""Offline RC16 test using the RC14 synthetic account fixture."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

html = (Path(__file__).resolve().parents[1]/'index.html').read_text()
html = html.replace("const allowed=local||location.origin==='https://admin.sitewarrior.eu';","const allowed=true;")
html = html.replace('<head>', """<head><script>
window.snapshot16={revision:0,entries:{}};
window.fetch=async (url,options={})=>{
    const path=new URL(url).pathname;
    let out=[];
    if(path==='/api/session')out={user:{id:'testid',username:'kari',name:'Kari'},assistantEnabled:true,snapshot:snapshot16};
    if(path==='/api/snapshot'){
        const p=JSON.parse(options.body);
        snapshot16={revision:p.revision+1,entries:p.entries};
        out={revision:snapshot16.revision};
    }
    return new Response(JSON.stringify(out),{headers:{'Content-Type':'application/json'}});
};
</script>""",1)
errors=[]
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
    page=browser.new_page(offline=True,viewport={'width':390,'height':844},is_mobile=True,has_touch=True,bypass_csp=True)
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.set_default_timeout(4000)
    page.set_content(html,wait_until='domcontentloaded')
    page.locator('#boot113').wait_for(state='detached',timeout=20000)
    page.locator('#dock>.mobileNav10').filter(has_text='Today').click()
    center=page.locator('.cc16')
    def task(title,after=False):
        page.locator('[data-os4=taskNew]').click()
        form=page.locator('#taskForm')
        form.locator('[name=title]').fill(title)
        form.locator('summary').first.click()
        form.locator('[name=next16]').fill('Next '+title)
        if after:
            form.locator('[name=after16]').select_option(label='First')
        form.get_by_text('Save task',exact=True).click()
    task('First')
    task('Second',True)
    assert 'Waiting for First' in center.inner_text(),center.inner_text()
    assert center.locator('[data-block16]').count()==1
    center.locator('[data-block16] input').fill('09:00')
    center.get_by_text('Block time',exact=True).click()
    assert '09:00–09:30' in center.inner_text(),center.inner_text()
    center.locator('[data-os4=focusTask]').click()
    page.wait_for_timeout(1200)
    center.locator('[data-os4=focusReset]').click()
    assert '· First ·' in center.inner_text(),center.inner_text()
    page.locator('[data-os4-task]').first.check()
    assert 'Waiting for First' not in center.inner_text()
    assert 'Next Second' in center.inner_text()
    center.locator('[data-block16] input').fill('09:15')
    center.get_by_text('Block time',exact=True).click()
    assert center.locator('[data-os4=release16]').count()==1
    habit=page.locator('form[data-key=habits]')
    habit.locator('input').fill('Walk')
    habit.locator('button').click()
    page.locator('[data-os4-check=habits]').check()
    assert '1 / 1' in center.inner_text()
    page.wait_for_function("JSON.stringify(snapshot16.entries).includes('focusHistory16') && JSON.stringify(snapshot16.entries).includes('Walk')")
    center.locator('[data-os4=advise16]').click()
    assert 'Second' in page.locator('#personalChat184 textarea').input_value()
    assert not errors,errors
    print('PASS RC16 dependencies, time blocking, focus history, next action and AI review')
    browser.close()
