/* /wca/ and optional statistics. Run after build, from the repository root.
   Site and collector are loopback servers with a stand-in tag; nothing reaches Google. */
const {chromium}=require('playwright')
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path')
const root=path.resolve('dist'),types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'}
const tag=`(()=>{const u=new URL('/collect',document.currentScript.src).href,held=[...dataLayer].map(x=>[...x]);
 const push=dataLayer.push.bind(dataLayer);dataLayer.push=(...r)=>{held.push(...r.map(x=>[...x]));return push(...r)}
 addEventListener('pagehide',()=>navigator.sendBeacon(u,JSON.stringify(held)))})()`
const listen=f=>new Promise(ok=>{const s=http.createServer(f);s.listen(0,'127.0.0.1',()=>ok({s,url:'http://127.0.0.1:'+s.address().port}))})
const wait=ms=>new Promise(ok=>setTimeout(ok,ms)),got=[];let tags=0,site,sink
const FRAME='iframe[title="PE.LAB · GA4"]'
;(async()=>{
 sink=await listen((q,r)=>{if(q.method==='GET'){tags++;r.setHeader('Content-Type','text/javascript');return r.end(tag)}
  let b='';q.on('data',d=>b+=d).on('end',()=>{got.push(b+' '+(q.headers.referer||''));r.statusCode=204;r.end()})})
 site=await listen((q,r)=>{
  const p=new URL(q.url,'http://x').pathname,f=path.join(root,p.endsWith('/')?p+'index.html':p)
  if(!fs.existsSync(f)){r.statusCode=404;return r.end()}
  let d=fs.readFileSync(f)
  if(p==='/pseo/analytics.js')d=String(d).replace('https://poweraidc-hub.pages.dev',site.url).replace(/G-[A-Z0-9]{10}/,'G-TEST000001').replace('https://www.googletagmanager.com',sink.url)
  if(p==='/pseo/measurement/')d=String(d).replace(/https:\/\/[^;\s"]+/g,sink.url)
  r.setHeader('Content-Type',types[path.extname(f)]||'application/octet-stream');r.end(d)})
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--disable-background-networking','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']})
 const events=p=>p.evaluate(s=>[...document.querySelector(s).contentWindow.dataLayer].map(r=>[...r]).filter(r=>r[0]==='event').map(r=>r.slice(1)),FRAME)
 const edit=async p=>{if(await p.locator('.toggle').isVisible())await p.click('.toggle')}
 try{
  for(const viewport of [{width:390,height:844},{width:1366,height:768}]){
   const ctx=await browser.newContext({viewport,locale:'zh-TW',serviceWorkers:'block'}),p=await ctx.newPage(),errors=[]
   p.on('pageerror',e=>errors.push(e.message));tags=0;got.length=0
   await p.goto(site.url+'/wca/');await wait(200)
   assert.equal(await p.locator('#pe-consent .pc-card').isVisible(),true)
   assert.equal(await p.locator(FRAME).count(),0);assert.equal(tags,0)
   await p.click('#pe-consent [data-choice=deny]');await edit(p);await p.click('button[type=submit]');await wait(200)
   assert.equal(await p.locator(FRAME).count(),0);assert.equal(tags,0,'declined: nothing is loaded')
   await p.click('[data-action=lang]');assert.match(await p.innerText('#pe-consent .pc-open'),/Privacy/)
   await p.click('[data-action=lang]');assert.match(await p.innerText('#pe-consent .pc-open'),/隱私/)
   // Share link carrying a recognisable value, then consent and one run.
   await edit(p);await p.fill('[name="ac:0"]','183.4567');await p.click('button[type=submit]')
   await p.click('[data-action=share]');const link=await p.inputValue('#link');await p.click('[data-action=close]')
   await p.goto('about:blank');await p.goto(link)
   assert.equal(await p.inputValue('[name="ac:0"]'),'183.4567')
   await p.click('#pe-consent .pc-open');await p.click('#pe-consent [data-choice=allow]');await wait(300)
   assert.deepEqual((await events(p)).map(e=>e[0]),['page_view'],'consent starts at the current page')
   await edit(p)
   const run=await p.locator('button[type=submit]').boundingBox(),pill=await p.locator('#pe-consent .pc-open').boundingBox()
   assert(run.x+run.width<=pill.x||run.y+run.height<=pill.y||run.y>=pill.y+pill.height,'Privacy button must not cover Run')
   if(process.env.SHOT)await p.screenshot({path:process.env.SHOT+viewport.width+'.png'})
   await p.click('button[type=submit]');await wait(200)
   const list=await events(p)
   assert.deepEqual(list.map(e=>e[0]),['page_view','calc_run'])
   for(const e of list){assert.equal(e[1].page_location,site.url+'/wca/');assert.equal(e[1].tool_id,'wca')}
   await p.reload();await wait(300)
   assert.deepEqual((await events(p)).map(e=>e[0]),['page_view','tool_open'])
   await wait(200)
   assert(got.length>=1&&got.some(x=>x.includes('calc_run')))
   assert(!/183\.4567|#wca|wca=/.test(got.join()+JSON.stringify(list)),'inputs and share code stay on the page')
   got.length=0
   await p.click('#pe-consent .pc-open');await p.click('#pe-consent [data-choice=deny]');await wait(200)
   await edit(p);await p.click('button[type=submit]');await p.goto('about:blank');await wait(200)
   assert.deepEqual(got,[],'withdrawn: nothing is sent');assert.deepEqual(errors,[])
   await ctx.close();console.log('PASS /wca/ consent, decline, share privacy, run count, withdrawal at',viewport.width)
  }
 }finally{await browser.close();site.s.close();sink.s.close()}
})().catch(e=>{console.error(e);process.exit(1)})
