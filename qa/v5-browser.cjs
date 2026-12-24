// Browser-level acceptance for an already built site. Routes are fulfilled from disk, never from the Internet.
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')
const origin='http://pelab.test', shots=process.env.SCREEN_DIR
if(shots)fs.mkdirSync(shots,{recursive:true})
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN})
 console.log('Chromium',browser.version())
 try{
 const errors=[],outside=[]
 async function create(width,height,lang='zh',file=false){
   const page=await browser.newPage({locale:lang==='zh'?'zh-TW':'en-US',viewport:{width,height},hasTouch:width<900,isMobile:width<900,acceptDownloads:true,serviceWorkers:'block'})
   page.setDefaultTimeout(5000)
   page.on('pageerror',e=>{errors.push(e.message);console.log('runtime error',e.message)})
   page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,160))})
   await page.route('**/*',route=>{
     const u=new URL(route.request().url())
     if(file&&u.protocol==='file:')return route.continue()
     if(!file&&u.origin===origin){
       const f='dist'+u.pathname+(u.pathname.endsWith('/')?'index.html':'')
       if(fs.existsSync(f))return route.fulfill({path:f})
     }
     outside.push(u.href.slice(0,130));return route.abort()
   })
   return page
 }
 const shot=async(p,name)=>{if(shots)await p.screenshot({path:path.join(shots,name+'.png')})}
 const events=(p,k)=>p.evaluate(k=>dataLayer.filter(v=>v[0]==='event'&&v[1]===k).length,k)
 const wait=async(p,r)=>{await p.waitForSelector('[data-current-route="'+r+'"] [data-pe-view="'+r+'"]:visible');await p.waitForTimeout(80)}
 const go=async(p,r)=>{await p.evaluate(r=>location.hash='/'+r,r);await wait(p,r)}
 async function routes(p){
  const names=await p.locator('[data-pe-view]').evaluateAll(list=>list.map(e=>e.dataset.peView))
  assert.equal(names.length,18)
  let n=0
  for(const r of names){
   await go(p,r)
   const result=await p.evaluate(r=>{
    const w=document.getElementById('pe-workspace')
    const object=V5Projects.snapshot(r)
    return [document.querySelectorAll('[data-pe-view]:not([hidden])').length,w.scrollTop,w.scrollWidth-w.clientWidth,document.documentElement.scrollWidth-innerWidth,object?V5Projects.apply(r,object.s):null]
   },r)
   const able=!['topology','home','archive'].includes(r)
   assert.deepEqual(result,[1,0,0,0,able?true:null],r+' layout/project '+result)
   if(able)n++
  }
  assert.equal(n,15)
  assert.equal(await events(p,'page_view'),18)
  assert.equal(await events(p,'tool_open'),16)
  assert.equal(await events(p,'calc_run'),0)
 }
 for(const [w,h,lang] of [[320,568,'zh'],[375,667,'zh'],[390,844,'zh'],[430,932,'en'],[1366,768,'zh'],[1440,900,'en']]){
   const p=await create(w,h,lang)
   await p.goto(origin+'/?lang='+lang);await wait(p,'home')
   assert.equal(await p.evaluate(()=>PE5.prod),false)
   const r=await p.locator('.v5-entries a').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect()).filter(b=>b.bottom<=innerHeight&&b.x>=0&&b.right<=innerWidth&&b.height>0))
   assert.equal(r.length,3,'homepage entries at '+w)
   await shot(p,'home-'+w+'-'+lang)
   await p.click('#v5-play')
   await p.focus('#v5-d');await p.keyboard.press('ArrowRight')
   assert.equal(await p.textContent('#v5-out'),'12.24 V')
   await routes(p)
   console.log('PASS',w+'x'+h,lang,'3 first-screen links, 18 views, 15 project round trips, no automatic calc_run')
   await p.close()
 }
 const p=await create(390,844)
 await p.goto(origin+'/#/buck');await wait(p,'buck-design')
 await p.click('#pe-back-home');await wait(p,'home')
 await p.click('.v5-entries a[href="#/loss"]');await wait(p,'loss')
 await p.click('[data-v5l-f="200"]');await p.waitForTimeout(650)
 assert.equal(await events(p,'calc_run'),1)
 assert.equal(await events(p,'entry_click'),1)
 assert.equal(await p.evaluate(()=>V5Calc.summary('loss')[0][1]),'27.32 W')
 await shot(p,'loss-200')
 await p.click('#loss .v5-fold');assert(!await p.isVisible('#freq-manual'))
 await p.click('#loss .v5-fold')
 await p.fill('#freq-manual','300');await p.fill('#freq-manual','325');await p.waitForTimeout(700)
 assert.equal(await events(p,'calc_run'),2)
 await p.fill('#freq-manual','');await p.waitForTimeout(630)
 assert.equal(await events(p,'calc_run'),2)
 await p.fill('#freq-manual','200');await p.waitForTimeout(600)
 await p.click('#v5-actions [data-job="save"]')
 await p.fill('#v5-name','example <b>round trip</b>')
 await p.click('#v5-dlg [data-job="save"]')
 await p.click('#v5l-slot-1');await p.click('[data-v5l-f="100"]')
 await p.click('#v5-projects');assert.equal(await p.locator('.v5-file strong b').count(),0)
 await p.click('[data-job="load0"]')
 assert.equal(await p.evaluate(()=>V5Calc.get('loss').freq),200)
 assert.equal(await p.evaluate(()=>V5Calc.get('loss').otherCase.freq),500)
 await p.click('#v5-actions [data-job="share"]')
 const url=await p.inputValue('#v5-link')
 assert(url.startsWith(origin+'/#/loss~')&&!url.includes('example'))
 await p.click('#v5-dlg [data-job="copy"]')
 assert.equal(await events(p,'design_share'),1)
 await p.click('#v5-actions [data-job="report"]')
 assert(await p.locator('#v5-dlg').evaluate(el=>el.scrollWidth<=el.clientWidth),'report width')
 await shot(p,'report-390')
 const [file]=await Promise.all([p.waitForEvent('download'),p.click('#v5-dlg [data-job="download"]')])
 const text=fs.readFileSync(await file.path(),'utf8')
 assert(text.includes('27.32 W')&&text.includes('39.80 W')&&text.includes('window.print()'))
 assert.equal(await events(p,'design_export'),1)
 await p.click('#v5-dlg [data-job="close"]')
 const leaked=await p.evaluate(()=>JSON.stringify(dataLayer))
 assert(!leaked.includes('round trip')&&!leaked.includes('otherCase')&&!leaked.includes('irms'))
 await p.goto(origin+'/#/home');await wait(p,'home');await p.goto(url);await wait(p,'loss')
 assert(!p.url().includes('~'))
 assert.equal(await p.evaluate(()=>V5Calc.get('loss').freq),200)
 assert.equal(await p.evaluate(()=>V5Projects.apply('loss',JSON.parse('{"__proto__":{"x":"test"}}'))),false)
 console.log('PASS legacy buck, live calculation debounce, invalid input, save, restore, share, HTML report and parameter redaction')
 await go(p,'pe-lab');await p.selectOption('#vf-case','2')
 assert.equal(await events(p,'topology_select'),1)
 const [wave]=await Promise.all([p.waitForEvent('download'),p.click('#x-csv')])
 assert(fs.statSync(await wave.path()).size>100)
 assert.equal(await events(p,'waveform_export'),1)
 await p.click('#vf-max');await p.waitForSelector('#vf-scope[open]');await shot(p,'scope-portrait')
 await p.setViewportSize({width:844,height:390});await p.waitForTimeout(220);await shot(p,'scope-landscape')
 await p.click('#vf-scope .vf-expand');await p.setViewportSize({width:390,height:844})
 await p.click('#vf-loss');await wait(p,'loss')
 await p.click('#v5-ref');await wait(p,'pe-benchmark')
 assert.equal(await p.evaluate(()=>V5Bench.get().topology),'llc')
 await shot(p,'benchmark-390')
 await p.evaluate(()=>{
   const a=document.querySelector('#v5-benchmark a[href^="https:"]')
   a.addEventListener('click',e=>e.preventDefault(),{once:true});a.click()
 })
 assert.equal(await events(p,'datasheet_click'),1)
 assert((await events(p,'compare_select'))>=1)
 await go(p,'llc')
 await p.click('[data-v5l-mode="zvs"]')
 assert.equal(await events(p,'mode_change'),1)
 await go(p,'aidc');await p.click('[data-vf-rail="50"]');await p.selectOption('#vf-load','120')
 await shot(p,'aidc-50')
 assert.equal(await events(p,'aidc_bus_select'),1)
 const queue=await p.evaluate(()=>dataLayer.filter(x=>x[0]==='event').map(x=>x[1]))
 console.log('Browser events', [...new Set(queue)].join(', '))
 console.log('PASS LLC waveform rotation, loss to LLC reference and AIDC 50 V')
 const cases=fs.readdirSync('public/tools').filter(x=>x!=='examples')
 assert.equal(cases.length,12)
 for(const slug of cases){
   await p.goto(origin+'/tools/'+slug+'/');await p.locator('[data-open]').first().click();await p.waitForURL(u=>u.searchParams.get('preset')===slug)
   await p.waitForFunction(()=>!!(window.V5Calc&&window.PE5&&window.V5Projects))
   const ok=await p.evaluate(id=>{
     const r=V5Calc.routeFor(id),s=V5Calc.get(r)
     return location.hash==='#/'+r&&Object.entries(V5Calc.presets[id]).every(([k,v])=>s[k]===v)
   },slug)
   assert(ok,slug)
   assert.equal(await events(p,'preset_loaded'),1);assert.equal(await events(p,'calc_run'),0)
 }
 console.log('PASS 12 actual case CTAs, exact preset states and one preset_loaded each')
 await p.close()
 if(process.env.LOCAL_FILE){
   const q=await create(390,844,'zh',true)
   await q.goto(pathToFileURL(path.resolve(process.env.LOCAL_FILE)).href);await wait(q,'home')
   assert.equal(await q.evaluate(()=>PE5.prod),false)
   await routes(q)
   await go(q,'llc')
   for(const slug of cases){
     await q.locator('[data-pe-view]:visible .v5l-examples').click()
     const doc=q.frameLocator('#pelocal iframe')
     await doc.locator('a[href*="'+slug+'"],a[data-offline-path*="'+slug+'"]').first().click()
     await doc.locator('[data-open]').first().click()
     await q.waitForFunction(id=>{
       const r=V5Calc.routeFor(id),s=V5Calc.get(r)
       return document.querySelector('#pelab-v2').dataset.currentRoute===r&&Object.entries(V5Calc.presets[id]).every(([k,v])=>s[k]===v)
     },slug)
   }
   assert.equal(await events(q,'pseo_cta_click'),12)
   console.log('PASS single HTML, 18 routes, 15 projects, 12 offline CTAs and local event queue')
   await q.close()
 }
 assert.deepEqual(errors,[]);assert.deepEqual(outside,[])
 console.log('PASS no runtime/console errors or outbound requests')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
