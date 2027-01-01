/* Withdrawal must discard events the tag is still holding. Run after build, from the repository root.
   A stand-in tag buffers events and flushes them when its frame goes away, as gtag.js does.
   Site and collector are loopback servers; nothing reaches Google. */
const {chromium}=require('playwright')
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path')
const root=path.resolve('dist'),types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'}
const tag=`(()=>{
 const url=new URL('/collect',document.currentScript.src).href,held=[],log=window.dataLayer,push=log.push.bind(log)
 const keep=a=>{if(a[0]==='event')held.push(a[1])}
 log.push=(...rows)=>{rows.forEach(keep);return push(...rows)}
 log.forEach(keep)
 addEventListener('pagehide',()=>{
  if(!held.length)return
  const body=how=>how+':'+held.join()
  navigator.sendBeacon(url,body('beacon'))
  try{fetch(url,{method:'POST',mode:'no-cors',keepalive:true,body:body('fetch')})}catch{}
  try{const x=new XMLHttpRequest();x.open('POST',url);x.send(body('xhr'))}catch{}
 })
})()`
const got=[];let site,sink
const listen=handler=>new Promise(done=>{const s=http.createServer(handler);s.listen(0,'127.0.0.1',()=>done({s,url:'http://127.0.0.1:'+s.address().port}))})
const wait=ms=>new Promise(done=>setTimeout(done,ms))
;(async()=>{
 sink=await listen((req,res)=>{
  if(req.method==='GET'){res.setHeader('Content-Type','text/javascript');return res.end(tag)}
  let body='';req.on('data',d=>body+=d).on('end',()=>{if(body)got.push(body);res.statusCode=204;res.end()})
 })
 site=await listen((req,res)=>{
  const p=decodeURIComponent(new URL(req.url,'http://x').pathname),file=path.join(root,p.endsWith('/')?p+'index.html':p)
  if(!fs.existsSync(file)){res.statusCode=404;return res.end()}
  let data=fs.readFileSync(file)
  if(p==='/pseo/analytics.js')data=String(data).replace('https://poweraidc-hub.pages.dev',site.url).replace(/G-[A-Z0-9]{10}/,'G-TEST000001').replace('https://www.googletagmanager.com',sink.url)
  if(p==='/pseo/measurement/')data=String(data).replace(/https:\/\/[^;\s"]+/g,sink.url)
  res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');res.end(data)
 })
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--disable-background-networking','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']})
 const open=async context=>{
  const page=await context.newPage()
  await page.goto(site.url+'/#/loss');await page.waitForSelector('[data-current-route="loss"]')
  return page
 }
 const start=async()=>{
  const context=await browser.newContext({locale:'zh-TW',serviceWorkers:'block'}),page=await open(context)
  await page.click('#pe-consent [data-choice=allow]');await wait(300)
  await page.evaluate(()=>{location.hash='#/llc'});await page.waitForSelector('[data-current-route="llc"]')
  // Automatic page views must be off before 'js' starts the property's own tag set-up.
  const log=await page.evaluate(()=>[...document.querySelector('iframe[title="PE.LAB · GA4"]').contentWindow.dataLayer].map(row=>[...row].map(x=>x instanceof Date?'':x)))
  const js=log.findIndex(row=>row[0]==='js'),off=log.findIndex(row=>row[0]==='set'&&row[1]?.send_page_view===false)
  assert(off>=0&&off<js,'automatic page views are disabled before js')
  assert.equal(await page.evaluate(()=>PE5.active),true);got.length=0
  return {context,page}
 }
 try{
  let {context,page}=await start()
  await page.goto(site.url+'/weekly/');await wait(400)
  assert(got.some(x=>x.startsWith('beacon:')&&x.includes('page_view')),'a normal leave must still deliver held events')
  await context.close()
  console.log('PASS normal page leave still delivers held events')
  ;({context,page}=await start())
  const other=await open(context);await wait(300)
  assert.equal(await other.evaluate(()=>PE5.active),true)
  got.length=0
  await page.click('#pe-consent .pc-open');await page.click('#pe-consent [data-choice=deny]');await wait(500)
  for(const p of [page,other])assert.equal(await p.locator('iframe[title="PE.LAB · GA4"]').count(),0)
  await page.close();await other.close();await wait(400)
  assert.deepEqual(got,[],'withdrawal must discard held events in every tab')
  await context.close()
  console.log('PASS withdrawal discards held events in both tabs, including on close')
 }finally{await browser.close();site.s.close();sink.s.close()}
})().catch(e=>{console.error(e);process.exit(1)})
