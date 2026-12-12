"""Legacy memory and RC16 Focus against a temporary authenticated SQLite API."""
import os
from pathlib import Path
import socket
import subprocess
import tempfile
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
legacy = subprocess.check_output(['git', 'show', '2b04f670eaebc22f2c347652a474ca1de07d571f:index.html'], cwd=root)
with tempfile.TemporaryDirectory() as temp, sync_playwright() as pw:
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        port = sock.getsockname()[1]
    origin = f'http://127.0.0.1:{port}'
    env = {k: os.environ[k] for k in ('PATH','SystemRoot','TEMP','TMP') if k in os.environ}
    env.update(PORT=str(port), JARVIS_DB=str(Path(temp)/'test.sqlite'))
    password = 'local-fixture-123'
    for name in ['alpha','bravo']:
        subprocess.run(['node','server/create-user.mjs',name,name],cwd=root,env=env,
                       input=password,text=True,check=True)
    api = subprocess.Popen(['node','server/server.mjs'],cwd=root,env=env,stdout=subprocess.PIPE)
    try:
        assert b'listening' in api.stdout.readline()
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),headless=True)
        def account(name):
            page = browser.new_page(service_workers='block')
            page.set_default_timeout(12000)
            page.route('**/*',lambda route: route.continue_() if route.request.url.startswith(origin+'/') else route.abort())
            page.on('dialog',lambda dialog:dialog.accept())
            result = page.request.post(origin+'/api/login',headers={'Origin':origin},data={'username':name,'password':password})
            assert result.ok,result.status
            return page
        a = account('alpha')
        def center(page, path='/'):
            page.goto(origin+path,wait_until='domcontentloaded')
            page.locator('#jarvisContext8').wait_for(state='attached')
            page.locator('#boot113').wait_for(state='detached',timeout=20000)
            page.evaluate("JarvisContextUI.open('memory')")
            d=page.locator('#jarvisContext8')
            d.get_by_text('Add memory',exact=False).first.wait_for()
            return d
        a.route(origin+'/legacy',lambda r:r.fulfill(body=legacy,content_type='text/html; charset=utf-8'))
        d=center(a,'/legacy')
        d.get_by_text('Add memory',exact=False).first.click()
        d.locator('textarea').fill('Legacy preference')
        def click(label):
            d.get_by_role('button',name=label,exact=True).click()
        click('Save memory')
        click('Edit')
        d.locator('textarea').fill('Legacy updated')
        click('Save memory')
        d.get_by_text('Legacy updated',exact=True).wait_for()
        d=center(a)
        d.get_by_text('Legacy updated',exact=True).wait_for()
        print('PASS: RC14.1 HTML and RC15 API, legacy create/edit, RC15 read')
        a.evaluate("JarvisContextUI.candidate('Respond in French',null); JarvisPreviewStorage.flush()")
        d=center(a)
        d.get_by_text('Respond in French',exact=True).wait_for()
        a.evaluate("JarvisPreviewStorage.flush()")
        b=account('bravo')
        center(b).get_by_text('No memories yet.',exact=False).wait_for()
        assert 'Respond in French' not in b.evaluate('JSON.stringify(JarvisSession.snapshot)')
        click('Reject')
        d.get_by_text('Suggestion discarded.',exact=True).wait_for()
        d=center(a)
        assert not d.get_by_text('Respond in French',exact=True).count()
        click('Delete')
        d.get_by_text('Memory deleted.',exact=False).wait_for()
        center(a).get_by_text('No memories yet.',exact=False).wait_for()
        print('PASS: proposals survive reload, other account empty, rejection and deletion survive reload')
        # RC16 persists a running session through the same revision-checked API.
        def desktop(page):
            page.goto(origin,wait_until='domcontentloaded')
            page.locator('#jarvisContext8').wait_for(state='attached')
            page.locator('#boot113').wait_for(state='detached',timeout=20000)
            if not page.locator('.cc16').is_visible():
                page.locator('#dock [data-bottom-group="Command"]').click()
                page.locator('[data-sheet-module="Today"]').first.click()
            page.locator('.cc16').wait_for()
            assert page.locator('.cc16').evaluate('el=>el.scrollWidth<=el.clientWidth+1')

        def daily(page):
            page.evaluate("JarvisPreviewStorage.flush()")
            return page.evaluate("JSON.parse(JarvisPreviewStorage.getItem('human-sargulis-v1')).state.dailyOS4")

        desktop(a)
        a.locator('[data-os4=focus]').click()
        session=daily(a)['focus16']
        a.wait_for_timeout(1100)
        a.locator('[data-os4=focus]').click()
        paused=daily(a)['focus16']
        assert paused['start'] is None and 0 < paused['left'] < 1500000
        desktop(a)
        assert daily(a)['focus16']==paused
        a.locator('[data-os4=focus]').click()
        assert daily(a)['focus16']['id']==session['id']
        browser.close()
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),headless=True)
        a=account('alpha')
        desktop(a)
        assert daily(a)['focus16']['id']==session['id']
        a.evaluate('''() => {const now=Date.now.bind(Date); Date.now=()=>now()+1600000;}''')
        a.locator("[data-os4=focusReset]").wait_for(state="detached")
        assert daily(a)['focusHistory16'][0]['ms']==1500000
        desktop(a)
        assert [x['id'] for x in daily(a)['focusHistory16']]==[session['id']]
        b=account('bravo')
        desktop(b)
        assert session['id'] not in b.evaluate('JSON.stringify(JarvisSession.snapshot)')
        print('PASS: RC16 desktop, pause, reload, browser restart, single completion and isolation')
        browser.close()
    except Exception as exc:
        import traceback
        for frame in reversed(traceback.extract_tb(exc.__traceback__)):
            if Path(frame.filename).name == 'test-compat.py':
                print(f"::error file=scripts/test-compat.py,line={frame.lineno}::{type(exc).__name__} in {frame.name}")
                break
        raise
    finally:
        api.terminate()
        api.wait(timeout=10)
