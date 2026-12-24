// Synthetic locations and a mock document. No analytics requests can be sent.
const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict')
const code=fs.readFileSync('public/pseo/analytics.js','utf8')
const host='https://poweraidc-hub.pages.dev'
function run(url,opts={}){
 const location=new URL(url),loads=[],hooks={},state={qa:opts.qa}
 const ctx={URL,URLSearchParams,location,addEventListener(k,f){hooks[k]=f},
  history:{replaceState(a,b,path){location.href=new URL(path,url).href}},
  localStorage:{getItem(){return state.qa},setItem(k,v){state.qa=v}},
  document:{referrer:'https://ref.example/a?private=123',title:'Test',body:{dataset:opts.article||{}},
   querySelector(){return opts.local},createElement(){return {}},head:{append(o){loads.push(o.src)}},
   getElementById(id){return id==='pelab-v2'&&!opts.article?{}:null},addEventListener(k,f){hooks[k]=f}}}
 ctx.window=ctx
 vm.runInNewContext(code,ctx)
 return {w:ctx,loads,hooks,all:ctx.dataLayer,events:k=>ctx.dataLayer.filter(x=>x[0]==='event'&&x[1]===k)}
}
for(const [url,opts] of [['file:///preview.html'],['http://192.168.2.4:8401/review'],[host+'/?qa=1'],[host,{local:true}],[host,{qa:'1'}],['https://preview.example/']]){
 const t=run(url,opts)
 assert(!t.w.PE5.prod)
 assert.equal(t.loads.length,0)
}
const t=run(host+'/?utm_source=threads&utm_medium=social&private=123#/llc')
assert.deepEqual(t.loads,['https://www.googletagmanager.com/gtag/js?id=G-E1GDE74W1X'])
for(const r of ['llc','llc','loss','loss','home','archive'])t.w.PE5.view(r)
assert.equal(t.events('page_view').length,4);assert.equal(t.events('tool_open').length,2)
assert.equal(t.events('page_view')[0][2].page_location,host+'/?utm_source=threads&utm_medium=social#/llc')
for(const k of ['calc_run','preset_loaded','topology_select','mode_change','design_export','design_share','result_copy','waveform_export','compare_select','datasheet_click']){
 t.w.PE5.track(k,{tool_id:'llc',name:'private',params:'private',raw_input:1.234})
 assert.equal(t.events(k).length,1)
}
assert(!JSON.stringify(t.all).includes('private'))
const share=run(host+'/#/loss~YWJj')
assert.equal(share.w.location.hash,'#/loss')
assert.equal(share.w.PE5.take().code,'YWJj')
assert.equal(share.w.PE5.take(),null)
assert(!JSON.stringify(share.all).includes('YWJj'))
const old=run(host+'/?utm_source=seo&utm_medium=pseo&utm_campaign=llc-loss-100khz-1kw#/loss')
old.w.PE5.view('loss')
assert.equal(old.events('page_view')[0][2].page_location,host+'/#/loss')
const c=run(host+'/tools/llc-gain-q02/',{article:{tool:'llc',slug:'llc-gain-q02'}})
assert.equal(c.events('page_view').length,1)
c.hooks.click({target:{closest(v){return v==='a'?{hasAttribute:k=>k==='data-open',closest:()=>null}:null}}})
assert.equal(c.events('pseo_cta_click').length,1)
console.log('PASS virtual views, CTA, event allowlist, share scrubbing, campaign attribution, canonical-only tag and QA exclusions (mock document, zero network)')
