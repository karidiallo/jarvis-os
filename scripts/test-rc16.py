"""Offline RC16 test using the RC14 synthetic account fixture."""
from pathlib import Path
import os
import json
from datetime import datetime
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
    page.set_default_timeout(12000)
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
    # Reopen an authenticated snapshot near a DST boundary with real domain records.
    snapshot=page.evaluate("snapshot16")
    key='human-sargulis-v1'
    record=json.loads(snapshot['entries'][key])
    state=record['state']
    day='2026-03-08'
    state['tasks']=[
        dict(id='base',title='Prerequisite',estimate=30,status='todo',priority='p4',ws='Personal'),
        dict(id='goal',title='Deliver',after16='base',goalId='g',status='todo',ws='Personal'),
        dict(id='long',title='Long task',estimate=600,priority='p1',due=day,status='todo',ws='Personal'),
        dict(id='sun',title='Sunday only',repeat5='weekly',weekdays5='0',repeatStart5=day,ws='Personal',status='todo')]
    state['events']=[dict(id='meeting',title='Meeting',date=day,time='09:00',endTime='10:00',ws='Personal')]
    state['life']['Goals']=[
        dict(id='g',title='Launch',progressMode4='steps',steps4=[
            dict(id='a',title='Prepare',done=True),dict(id='b',title='Publish',due=day,done=False)]),
        dict(id='n',title='Numeric',progressMode4='numeric',currentValue4=2,targetValue4=5)]
    state['dailyOS4']={'habits':[dict(id='walk',title='Workday walk',schedule16='weekdays',start=day,days={})]}
    snapshot['entries'][key]=json.dumps(record)
    other=browser.new_page(offline=True,viewport={'width':390,'height':844},is_mobile=True,
                           has_touch=True,bypass_csp=True,timezone_id='America/Los_Angeles')
    other.on('pageerror',lambda e: errors.append(str(e)))
    other.clock.set_fixed_time(datetime.fromisoformat('2026-03-08T08:30:00+00:00'))
    other.set_content(html.replace('window.snapshot16={revision:0,entries:{}}',
                                   'window.snapshot16='+json.dumps(snapshot).replace('</','<\\/')),wait_until='domcontentloaded')
    other.locator('#boot113').wait_for(state='detached',timeout=20000)
    if not other.locator('.cc16').is_visible():
        other.locator('#dock>.mobileNav10').filter(has_text='Today').click()
    panel=other.locator('.cc16')
    assert panel.evaluate('el=>el.scrollWidth<=el.clientWidth+1')
    assert 'Next · Prerequisite · 10:00' in panel.inner_text(),panel.inner_text()
    assert panel.locator('progress').evaluate_all('els=>els.map(e=>e.value)')==[50,40]
    assert other.locator('[data-repeat5=sun]').count()==1
    assert not other.locator('[data-os4-check=habits]').count()
    form=panel.locator('[data-block16=base]')
    for start in ('02:15','09:45','10:00'):
        form.locator('input').fill(start)
        form.locator('button').first.click()
        assert panel.locator('[data-os4=release16]').count()==int(start=='10:00')
    other.locator('[data-os4-goalstep=b]').check()
    assert panel.locator('progress').first.evaluate('el=>el.value')==100
    other.locator('[data-os4=next]').click()
    assert other.locator('[data-os4-check=habits]').count()==1
    assert not other.locator('[data-repeat5=sun]').count()
    assert not errors,errors
    print('PASS RC16 local DST, recurrence, progress, deadline inheritance, calendar and free time')
    browser.close()
