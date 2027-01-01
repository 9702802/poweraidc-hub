/* Component-level smoke test. Run at repo root with Playwright and Chromium. */
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||(fs.existsSync('/usr/lib/chromium/chromium')?'/usr/bin/chromium':undefined)});
 try{
 const width=+process.env.FLOW_WIDTH||390,height=+process.env.FLOW_HEIGHT||844;
 const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true});
 page.setDefaultTimeout(4000);
 const errors=[];page.on('pageerror',e=>{errors.push(e);console.error(e)});
 const source=fs.readFileSync('src/components/PelabV2.astro','utf8').split('---').slice(2).join('---').replace(/<script[^>]*src="\/v5\/(?:scope|app)\.js(?:\?v=[\d.]+)?"[^>]*><\/script>/g,'');
 await page.route('**/*',route=>{
  const p=new URL(route.request().url()).pathname;
  if(p==='/')return route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><html data-lang="'+(process.env.FLOW_EN?'en':'zh')+'"><meta charset=utf-8><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{color:#eef;background:#080e16;margin:0}</style>'+source});
  if(/^\/(pelab-v2|v5)\/[\w.-]+$/.test(p)&&fs.existsSync('public'+p))return route.fulfill({path:'public'+p});
  return route.abort();
 });
 const screenshot=async id=>{if(process.env.SCREEN_DIR)await page.screenshot({path:process.env.SCREEN_DIR+'/vf-'+id+'.png'})};
 await page.goto('http://local.test/#/selector');await page.locator('[data-vf-run="buck"]').click();
 await page.waitForSelector('#pe-lab:visible');
 assert.equal(await page.evaluate(()=>V5Flow.get('pe-lab').r),144/250);
 await screenshot('buck');
 const result=await page.evaluate(()=>{
  const failed=[];
  for(const o of document.getElementById('x-model').options){
   const id=o.value;
   const reset=V5Flow.set('pe-lab',{id}),x=V5Flow.get('pe-lab');
   if(!reset||x.id!==id||!V5Flow.set('pe-lab',x)||!V5Flow.summary('pe-lab').length)failed.push(id);
   if(JSON.stringify(x)!==JSON.stringify(V5Flow.get('pe-lab')))failed.push(id+' snapshot');
   if(!V5Projects.apply('pe-lab',x))failed.push(id+' project');
  }
  for(const r of ['aidc','selector']){
   const x=V5Flow.get(r);
   if(!x||!V5Flow.set(r,x)||!V5Flow.summary(r).length||!V5Projects.apply(r,x))failed.push(r);
  }
  for(const [route,data] of [['pe-lab',{id:'bad'}],['pe-lab',{id:'llc',q:999}],['selector',{vmax:'<x>'}],['aidc',{loadKW:-1}],['aidc',{path:'<x>'}]]){
   if(V5Flow.set(route,data))failed.push('invalid '+route);
  }
  return failed;
 });
 assert.deepEqual(result,[]);
 for(const i of ['0','1','2','3','4','5']){
  await page.selectOption('#vf-case',i);
  const mode=await page.evaluate(()=>V5Flow.get('pe-lab').id);
  if(i==='0'||i==='2'){
   await page.click('#vf-max');await page.waitForSelector('#vf-scope[open]');await screenshot(mode+'-portrait');
   await page.setViewportSize({width:height,height:width});await screenshot(mode+'-landscape');
   await page.locator('#vf-scope .cl-player button').nth(1).click();
   const chart=page.locator('#vf-scope .cl-scope [role=img] svg');
   const bounds=await chart.boundingBox();
   await page.touchscreen.tap(bounds.x+.73*bounds.width,bounds.y+bounds.height*.5);
   const probe=await chart.locator('g[id$="-probe"]').evaluate(el=>el.getCTM().e);
   assert.ok(Math.abs(probe-.73*bounds.width)<2);
   await page.locator('#vf-scope .cl-line select').selectOption({index:1});
   await page.locator('#vf-scope .vf-expand').click();
   await page.setViewportSize({width,height});
  }
  await page.click('#vf-loss');await page.waitForSelector('#loss:visible');
  const p=await page.evaluate(()=>V5Calc.get('loss'));
  const expected=[240,120,1000,2000,2777.778,1000][Number(i)];
  console.log(mode,p.pout,p.freq,p.irms);
  assert.ok(Math.abs(p.pout-expected)<.01);
  await page.evaluate(()=>location.hash='/pe-lab');await page.waitForSelector('#pe-lab:visible');
 }
 await page.selectOption('#vf-case','2');await page.click('#vf-bench');
 await page.waitForSelector('#pe-benchmark:visible');
 assert.equal(await page.evaluate(()=>V5Bench.get().topology),'llc');
 assert.match(await page.locator('.b5-tag').first().innerText(),/LLC/);
 await page.evaluate(()=>location.hash='/aidc');await page.waitForSelector('#aidc:visible');
 await page.selectOption('#vf-load','120');await page.click('[data-vf-rail="50"]');
 assert.equal(await page.evaluate(()=>V5Flow.get('aidc').railV),50);
 assert.equal(await page.evaluate(()=>V5Flow.get('aidc').loadKW),120);
 const output=await page.textContent('[data-vf-rail="50"] small');
 assert.ok(Math.abs(parseFloat(output)-(120000/.9/.96/50)**2*.0001)<.05);
 await screenshot('aidc');
 await page.setViewportSize({width:1366,height:900});await screenshot('aidc-wide');
 assert.deepEqual(errors,[]);
 console.log('PASS · selector, 21 lab models, parameter round trip, 6 cases, loss transfer, scope rotation, AIDC 50 V');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
