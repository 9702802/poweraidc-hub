/* Browser checks for script timing and blocked files. Run after build, from the repository root.
   All documents use a synthetic origin fulfilled from dist/. The context is offline. */
const {chromium}=require('playwright')
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const origin='https://resilience.test',root=path.resolve('dist')
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'}
const base={n:4,irms:10,rd:33,es:10,qg:40,vg:10,freq:200,mag:8,other:3,pout:1000}
const encode=s=>Buffer.from(JSON.stringify({v:1,s})).toString('base64url')
const good='/#/loss~'+encode({...base,active:0,otherCase:{...base,freq:500}})
const bad='/#/loss~'+encode({...base,freq:1e9,active:0,otherCase:base})
async function open(browser,url,{block,late}={}){
 const context=await browser.newContext({offline:true,locale:'zh-TW',viewport:{width:390,height:844}})
 const page=await context.newPage(),errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.addInitScript(()=>{
  window.__sw=[]
  navigator.serviceWorker.register=url=>{window.__sw.push(url);return Promise.resolve({})}
 })
 await context.route('**/*',async route=>{
  const u=new URL(route.request().url())
  if(u.origin!==origin||u.pathname===block)return route.abort()
  if(u.pathname===late)await new Promise(done=>setTimeout(done,300))
  const file=path.join(root,u.pathname.endsWith('/')?u.pathname+'index.html':u.pathname)
  if(!fs.existsSync(file))return route.fulfill({status:404,body:''})
  return route.fulfill({contentType:types[path.extname(file)]||'application/octet-stream',body:fs.readFileSync(file)})
 })
 await page.goto(origin+url,{waitUntil:'load'})
 return {context,page,errors}
}
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--disable-background-networking','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND']})
 try{
  const daily='/daily/'+fs.readdirSync(path.join(root,'daily'))[0]+'/'
  for(const url of ['/','/weekly/',daily]){
   const {context,page}=await open(browser,url)
   await page.waitForFunction(()=>window.__sw.length)
   assert.deepEqual(await page.evaluate(()=>window.__sw),['/sw.js'],url)
   await context.close()
  }
  console.log('PASS service worker registered on home, weekly and daily pages')
  for(const options of [{},{late:'/v5/projects.js'},{late:'/v5/app.js'},{block:'/pseo/analytics.js'}]){
   const name=JSON.stringify(options)
   const {context,page,errors}=await open(browser,good,options)
   await page.waitForFunction(()=>document.getElementById('rd-manual').value==='33',null,{timeout:5000})
   await page.waitForFunction(()=>!document.getElementById('v5-bar').hidden,null,{timeout:5000})
   assert.equal(new URL(page.url()).hash,'#/loss',name)
   assert.equal(await page.textContent('#v5-toast'),'已還原設計參數',name)
   await page.fill('#rd-manual','40');await page.click('[data-v5l-f="500"]');await page.waitForTimeout(650)
   assert.deepEqual(errors,[],name)
   await context.close()
   const broken=await open(browser,bad,options)
   await broken.page.waitForFunction(()=>document.getElementById('v5-toast').textContent.includes('無法讀取'),null,{timeout:5000})
   assert.equal(await broken.page.inputValue('#rd-manual'),'20',name)
   assert.deepEqual(broken.errors,[],name)
   await broken.context.close()
  }
  console.log('PASS share links restore or report an error with late scripts and blocked analytics')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)})
