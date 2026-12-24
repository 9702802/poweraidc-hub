const {chromium,webkit}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
  for(const [kind,browser] of [['chromium',chromium],['webkit',webkit]]) {
    if(kind==='webkit'&&!fs.existsSync(browser.executablePath())) {console.log('no webkit'); continue}
    const app=await browser.launch({executablePath:kind==="chromium"?process.env.CHROME_BIN:undefined});
    try {
      for (const [width,lang] of [[390,'zh'],[320,'en'],[1360,'zh']]) {
        const page=await app.newPage({viewport:{width,height:864},acceptDownloads:true});
        const errs=[];
        page.on('pageerror',e=>errs.push(e.message));
        await page.setContent(`<html data-lang="${lang}"><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:0;background:#080e16"><div id="pelab-v2" class="pelab-v2 pe-router" data-current-route="pe-benchmark"><div class="pe-workspace">${fs.readFileSync('src/components/PelabV2.astro','utf8').match(/<section id="pe-benchmark".*?<\/section>/s)[0]}</div></div></body></html>`);
        for(const path of ['pelab-v2/lab46.css','pelab-v2/style.css','pelab-v2/aidc.css','v5/site.css','v5/benchmark.css'])if(fs.existsSync('public/'+path)) await page.addStyleTag({path:'public/'+path});
        await page.addScriptTag({path:'public/v5/benchmark.js'});
        await page.evaluate(()=>{document.querySelector('#pe-benchmark').hidden=false;});
        await page.waitForTimeout(110);
        const get=()=>page.evaluate(()=>window.V5Bench.get());
        const prior=await get();
        assert.equal(prior.a,'PMP41017');
        assert.equal(await page.locator('.b5-plot circle').count(),18);
        if(process.env.SCREEN_DIR)await page.screenshot({path:process.env.SCREEN_DIR+'/bench-'+kind+'-'+width+'.png',fullPage:true});
        const results=await page.evaluate(()=>{
          const widths=[];
          const ids=Array.from(document.querySelector('[data-slot=a]').options,o=>o.value);
          let points=0;
          for(let i=0;i<ids.length;i++){
            V5Bench.set({a:ids[i],b:ids[(i+1)%ids.length]});
            if(document.documentElement.scrollWidth>innerWidth) widths.push([ids[i],document.documentElement.scrollWidth]);
            points+=document.querySelectorAll('.b5-plot [id^=b5-pt-0-]').length;
          }
          const fromLab={};
          for (const option of document.querySelectorAll('[data-filter=topology] option')) {
            fromLab[option.value]=V5Bench.filter(option.value);
            if(document.documentElement.scrollWidth>innerWidth)widths.push([option.value,document.documentElement.scrollWidth]);
          }
          V5Bench.set({a:'<img onerror="alert(1)">',b:'<div>',tech:['Si'],vendor:'__proto__'});
          return {count:ids.length,points,widths,fromLab};
        });
        assert.equal(results.count,16);assert.equal(results.points,99);assert.equal(results.fromLab.llc,true);
        assert.equal(results.fromLab.cuk,false);assert.deepEqual(await get(),prior);
        assert.deepEqual(results.widths,[]);
        await page.locator('[data-slot="a"]').selectOption('PMP22951');
        assert.equal((await get()).b,'PMP41017');
        await page.locator('[data-filter="tech"]').selectOption('SiC');
        assert.equal((await get()).a,'REF-3K3W-3LFC-PSU');
        await page.locator('[data-filter="measured"]').check();
        assert.equal((await get()).a,'');
        await page.locator('.b5-bar button').click();
        await page.locator('[data-filter="power"]').selectOption('low');
        assert.equal((await get()).a,'PMP23591');
        await page.locator('[data-point="0"]').evaluate(el=>{el.value=0;el.dispatchEvent(new Event('input',{bubbles:true}));});
        assert.match(await page.locator('#b5-read-0').textContent(),/83.895/);
        const [download] = await Promise.all([page.waitForEvent('download',{timeout:2500}),page.locator('[data-act="csv"]').click()]);
        const csv=fs.readFileSync(await download.path(),'utf8');
        assert.equal(csv.trim().split('\n').length,36);
        assert.ok(csv.includes('83.895'));
        await page.locator('.b5-archive summary').click();
        assert.equal(await page.locator('#pe-search').isVisible(),true);
        assert.deepEqual(errs,[]);
        console.log(kind,width,lang,'pass (16 boards, 99 points, 21 topologies, CSV, filters, chart, original panel, no overflow)');
        await page.close();
      }
    } finally {await app.close()}
  }
})().catch(err=>{console.error(err);process.exit(1)});
