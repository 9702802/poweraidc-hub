"""Offline Playwright acceptance. No production requests. Run after npm run build.
CHROME_BIN=/path/to/chromium python qa/wca-browser.py
Optional: WCA_FILE=/absolute/path/to/copied-preview.html for release checks."""
import csv, io, json, os, pathlib, tempfile, urllib.parse
from playwright.sync_api import sync_playwright

# The WebKit offline flag also disables file://. All non-local requests are
# blocked by the request handler in both engines, including GA and CDNs.
wk=bool(os.getenv('WEBKIT_BIN'))
origin="https://pelab.test"
dist=pathlib.Path('dist').resolve()
standalone=pathlib.Path(os.environ.get('WCA_FILE', dist/'wca/index.html')).resolve()
work=tempfile.TemporaryDirectory()
target=pathlib.Path(work.name)
outside=[]
errors=[]
def route(r):
    u=urllib.parse.urlsplit(r.request.url)
    if u.scheme=='file':return r.continue_()
    if u.netloc=='pelab.test':
        f=(dist/u.path[1:]).resolve()
        if f.is_dir():f/='index.html'
        if f.is_relative_to(dist) and f.is_file():return r.fulfill(path=f)
    outside.append(u.netloc+u.path)
    return r.abort()

def page(w,h,lang):
    tab=browser.new_page(viewport={'width':w,'height':h},is_mobile=w<=600,has_touch=w<=600,
                         locale=lang,service_workers='block',offline=not wk,accept_downloads=True)
    tab.set_default_timeout(5000)
    # Statistics declined here. qa/wca-consent.cjs covers the consent panel.
    tab.add_init_script("try{localStorage.setItem('pelab.analytics.v1','deny')}catch{}")
    tab.on('pageerror',lambda err:errors.append(str(err)))
    tab.context.route('**/*',route)
    return tab

def press(key):
    tab.locator('[data-action="'+key+'"]').first.click()
def field(k):
    return tab.locator('[name="'+k+'"]')
def check():
    assert not errors,errors
    assert tab.locator('#out').is_visible()
    assert not any(word in tab.locator('body').inner_text() for word in ['NaN','Infinity','undefined','[object Object]'])
    assert not tab.evaluate('document.documentElement.scrollWidth>innerWidth+1')
    assert not tab.evaluate("""[...document.querySelectorAll('.route,.kpi,.graph,.metric,.scroll-table,.tools button,.segment,.stages')].filter(x=>x.offsetWidth).some(x=>x.scrollWidth>x.clientWidth+2)"""),tab.evaluate("""[...document.querySelectorAll('.route,.kpi,.graph,.metric,.scroll-table,.tools button,.segment,.stages')].filter(x=>x.offsetWidth&&x.scrollWidth>x.clientWidth+2).map(x=>[x.className,x.clientWidth,x.scrollWidth])""")
    assert not tab.evaluate("""[...document.querySelectorAll('svg')].some(x=>/NaN|Infinity/.test(x.outerHTML))""")
    if tab.locator('html').get_attribute('lang')=='en':
        assert not tab.evaluate(r"/[\u3400-\u9fff]/.test(document.querySelector('main').innerText)")
def download(kind):
    press('export')
    with tab.expect_download() as d:press('save:'+kind)
    f=target/d.value.suggested_filename
    d.value.save_as(f)
    assert f.stat().st_size>60
    return f

with sync_playwright() as pw:
    browser=pw.webkit.launch(executable_path=os.environ["WEBKIT_BIN"]) if wk else pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'),args=['--disable-background-networking','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND'])
    print('WebKit' if wk else 'Chromium',browser.version,flush=True)
    for w,h in [(320,568),(375,667),(390,844),(430,932),(768,1024),(900,720),(1366,768),(1440,900)]:
        for lang in ['zh-TW','en-US']:
            tab=page(w,h,lang)
            tab.goto(origin+'/')
            if w in [320,390,1366,1440]:
                link=tab.locator('a.wca-entry')
            else:
                tab.locator('[data-pe-cat="llc"]').click()
                link=tab.locator('#pe-subnav a[href="/wca/"]')
            link.click()
            tab.wait_for_url(origin+'/wca/')
            assert tab.locator('html').get_attribute('lang')==('zh-Hant' if lang=='zh-TW' else 'en')
            assert '5.238' in tab.locator('.cards').inner_text()
            assert '18/81' in tab.locator('.status').inner_text()
            check()
            for k in ['chain','pfc','llc','buck','boost','inv','flyback']:
                press('tab:'+k);check()
                assert tab.locator('.scope').is_visible()
                tab.locator('.where summary').click()
                assert tab.locator('.chips span').count()>3
                if w<=860:press('params')
                assert field('grid').is_visible()
                tab.locator('.limits summary').click()
                assert tab.locator('.limits input').first.is_visible()
                tab.locator('button[type="submit"]').click()
                check()
            tab.close()
            print('PASS',w,h,lang,'home or subnav + all tabs / controls / rerun / no overflow',flush=True)
    tab=page(390,844,'zh-TW')
    tab.goto(origin+'/wca/')
    press('share');v=tab.locator('#link').input_value()
    assert v.startswith(origin+'/wca/#wca=')
    press('close')
    press('stage:outage');press('mode:LOW_GAIN');check()
    assert '增益不足' in tab.locator('.graph').inner_text()
    press('stage:main')
    tab.locator('[data-choice="main:ripple:max"]').first.click()
    assert '最大漣波' in tab.locator('.graph').inner_text()
    tab.locator('.more summary').first.click()
    assert tab.locator('.sense').is_visible()
    press('params');field('pfcType').select_option('tt')
    field('bridge').select_option('hb')
    assert tab.locator('[data-action="export"]').is_disabled()
    assert tab.locator('.graph').count()==0
    field('grid').select_option('fine')
    tab.locator('button[type=submit]').click()
    assert '0.25°' in tab.locator('.status').inner_text()
    press('share');link=tab.locator('#link').input_value()
    assert link!=v
    press('close')
    tab.goto(origin+'/');tab.goto(link)
    assert field('bridge').input_value()=='hb' and field('pfcType').input_value()=='tt'
    assert field('grid').input_value()=='fine'
    tab.goto(origin+'/')
    tab.goto(origin+'/wca/#wca=bad!')
    assert '示例' in tab.locator('#message').inner_text()
    assert field('bridge').input_value()=='fb'
    tab.close()
    print('PASS cascade stage traces / malformed & valid share / stale export lock / fine mode',flush=True)

    tab=page(390,844,'zh-TW')
    tab.goto(standalone.as_uri());check()
    assert not tab.locator('[data-action=share]').count()
    assert not tab.locator('#pe-consent,iframe').count() and not tab.evaluate('!!window.PE5')
    report=download('html')
    text=report.read_text()
    assert all(v in text for v in ['5.238','8.7547','ZVS','增益不足','320','347.44','18 組','21','FHA'])
    assert not any(v in text for v in ['NaN','undefined','Infinity','<script'])
    csvfile=download('csv')
    rows=list(csv.reader(io.StringIO(csvfile.read_text(encoding='utf-8-sig'))))
    assert any(row[0]=='WARNING' for row in rows)
    assert any(len(row)>10 and row[2]=='linkedHold' and row[8]=='min' and abs(float(row[9])-5.23813)<1e-5 for row in rows)
    case=download('json')
    assert json.loads(case.read_text())['design']['kind']=='chain'
    press('tab:buck');press('params')
    press('reset');press('preset:400')
    assert '0.108333' in tab.locator('.metric').inner_text()
    press('params');press('tolerance:io')
    tab.locator('#nominal').fill('0.2');tab.locator('#pct').fill('0');press('set:io')
    tab.locator('button[type=submit]').click()
    assert 'DCM' in tab.locator('.modes').inner_text()
    assert '-0.0916667' in tab.locator('.metric').inner_text()
    tab.locator('[data-choice="main:valley:min"]').first.click()
    assert '0 A' in tab.locator('.graph h2').inner_text()
    text=download('html').read_text()
    assert 'DCM' in text and '零' in text and '臨界' in text
    press('params')
    field('vin:0').fill('15')
    assert tab.locator('.error').is_visible() and tab.locator('.graph').count()==0
    field('vin:0').fill('3')
    assert 'Buck' in tab.locator('.error').inner_text()
    field('vin:0').fill('')
    assert tab.locator('[data-action="export"]').is_disabled()
    tab.locator('#upload').set_input_files(case)
    assert '5.238' in tab.locator('.cards').inner_text()
    tab.locator('#upload').set_input_files({'name':'bad.json','mimeType':'application/json','buffer':b'{"format":"PE.LAB-WCA/1","design":{"kind":"constructor"}}'})
    assert '未載入' in tab.locator('#toast').inner_text()
    assert '5.238' in tab.locator('.cards').inner_text()
    press('lang');check()
    tab.goto(report.as_uri())
    assert tab.locator('table').count()==4
    assert tab.locator('li').count()>=3
    print('PASS standalone offline, downloaded HTML + CSV + JSON, warnings, reload, input validation, Threads 400 to 200 mA',flush=True)
    tab.close()
    browser.close()
assert not outside and not errors,(outside,errors)
print('PASS zero off-origin requests or runtime errors')
