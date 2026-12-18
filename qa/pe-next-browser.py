"""Smoke the local Astro build: python qa/pe-next-browser.py (Playwright + Chromium)."""
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass
server = ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(Path('dist').resolve())))
Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}'
def set_range(page, ident, val):
    page.locator('#'+ident).evaluate("(el, val) => { el.value = String(val); el.dispatchEvent(new Event('input', {bubbles:true})); }",val)
with sync_playwright() as pw:
    env=os.environ.get('CHROMIUM_EXECUTABLE')
    browser=pw.chromium.launch(executable_path=env,args=['--no-sandbox'])
    for label, viewport in [('desktop',{'width':1366,'height':900}),('mobile viewport',{'width':390,'height':844})]:
        p=browser.new_page(viewport=viewport, locale='zh-TW')
        p.route('**/*', lambda route: route.continue_() if route.request.url.startswith(url+'/') else route.abort())
        errors=[]
        p.on('pageerror', lambda err: errors.append(str(err)))
        p.goto(url+'/tools/llc/',wait_until='load')
        assert p.locator('h1').count()==1
        p.get_by_role('link',name='開啟互動工具').click()
        p.wait_for_selector('#llc-results',state='visible')
        summary=p.locator('#llc-results')
        for visible in ['7.80 A','156.05 V','220.69 V','感性']:
            assert visible in summary.inner_text(), (visible, summary.inner_text())
        assert p.locator('#llc-chart rect').count()==1
        set_range(p,'fn',.4); assert '容性' in summary.inner_text()
        set_range(p,'fn',1); set_range(p,'llc-bridge',1); set_range(p,'llc-bias',200)
        for visible in ['3.90 A','78.03 V','310.35 V']:
            assert visible in summary.inner_text(), (visible, summary.inner_text())
        p.goto(url+'/tools/semiconductor/',wait_until='load'); p.get_by_role('link',name='開啟互動工具').click()
        p.wait_for_selector('#semi-part-table',state='visible')
        table=p.locator('#semi-part-table')
        assert '235 pF' in table.inner_text() and '148 pF' in table.inner_text()
        p.locator('#semi-part-b').select_option('2')
        assert '600 V' in table.inner_text() and '不能直接排名' in table.inner_text()
        p.locator('#semi-part-a').select_option('2')
        assert '已選同一型號' in table.inner_text()
        assert p.locator('#eng-semi').is_visible()
        assert not errors, errors
        print(label+': LLC defaults / boundary / bridge / bias; semiconductor selections; both route launches; no uncaught JS error')
browser=None
server.shutdown()
