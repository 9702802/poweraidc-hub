// Run from the repo root. A VM has no network APIs. The gate double below is
// ONLY for validating event construction, not consent or Google delivery.
'use strict'
const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict')
const code=fs.readFileSync('public/pseo/analytics.js','utf8')
const host='https://poweraidc-hub.pages.dev' // compared as a string in a VM, never requested
function observe(ctx){
 const spy=[],marker='const gate=createGate()'
 assert.equal(code.split(marker).length,2,'review the measurement test seam')
 ctx.testGate={active:true,epoch:1,start(){},emit(name,data){spy.push({name,data})}}
 vm.runInContext(code.replace(marker,'const gate=window.testGate'),ctx,{filename:'analytics-fixture.js'})
 return name=>spy.filter(row=>row.name===name).map(row=>row.data)
}
module.exports={observe}
if(require.main===module){
 function run(url,opts={}){
   const location=new URL(url),hooks={},state=new Map()
   if(opts.qa)state.set('pelab.qa',opts.qa)
   if(opts.choice)state.set('pelab.analytics.v1',opts.choice)
   const ctx=vm.createContext({URL,URLSearchParams,location,navigator:{onLine:true},addEventListener(k,f){hooks[k]=f},
    history:{replaceState(a,b,path){location.href=new URL(path,url).href}},
    localStorage:{getItem(k){if(opts.unavailable)throw Error('storage unavailable');return state.get(k)??null},setItem(k,v){state.set(k,v)},removeItem(k){state.delete(k)}},
    document:{referrer:'https://ref.example/a?private=123',title:'Test',body:{dataset:opts.article||{}},
     querySelector(s){return s.includes('pelab-local')&&opts.local?{}:null},
     createElement(){assert.fail('no frame or script may be created without authorization')},
     head:{append(){assert.fail('No loader may run in the main document')}},
     getElementById(id){return id==='pelab-v2'&&!opts.article&&!opts.page?{}:null},addEventListener(k,f){hooks[k]=f}}})
   ctx.window=ctx.top=ctx
   // Real gate for negative tests. The mock body has no append, so no UI.
   let events
   if(opts.offline)ctx.offlineQuery={}
   if(opts.real)vm.runInContext(code,ctx)
   else events=observe(ctx)
   assert.equal(ctx.dataLayer,undefined)
   assert.equal(ctx.gtag,undefined)
   return {w:ctx,hooks,events}
 }
 for(const [url,opts] of [['file:///preview.html'],['http://localhost:8401/review'],[host+'/?qa=1'],[host+'/?qa=invalid'],[host+'/?qa=1&qa=0'],[host,{offline:true}],[host,{local:true}],[host,{qa:'1'}],['https://preview.example/']]){
   const t=run(url,{...opts,real:true,choice:'allow'})
   assert.equal(t.w.PE5.prod,false)
   assert.equal(t.w.PE5.active,false,'excluded even with stored consent')
 }
 for(const opts of [{},{choice:'deny'},{choice:'unknown'},{choice:'allow',unavailable:true}]){
   const t=run(host+'/#/llc',{...opts,real:true})
   if(!opts.unavailable)assert.equal(t.w.PE5.prod,true)
   t.w.PE5.view('llc')
   t.w.PE5.track('mode_change',{mode:'cr'})
   assert.equal(t.w.PE5.active,false)
   assert.equal(t.w.dataLayer,undefined)
   assert.equal(t.w.gtag,undefined)
 }
 console.log('PASS unmodified gate refuses absent/denied/invalid consent, storage errors, QA and preview (VM without UI)')
 const t=run(host+'/?utm_source=threads&utm_medium=social&private=123#/llc')
 for(const r of ['llc','llc','loss','loss','home','archive'])t.w.PE5.view(r)
 assert.equal(t.events('page_view').length,4);assert.equal(t.events('tool_open').length,2)
 assert.equal(t.events('page_view')[0].page_location,host+'/?utm_source=threads&utm_medium=social#/llc')
 assert(!JSON.stringify(t.events('page_view').slice(1)).includes('utm_'))
 assert(!JSON.stringify(t.events('page_view')).includes('private'))
 for(const k of ['preset_loaded','topology_select','mode_change','design_share','waveform_export','datasheet_click']){
   t.w.PE5.track(k,{tool_id:'llc',name:'private',params:'private',raw_input:1.234})
   assert.equal(t.events(k).length,1)
   assert(!/private|raw_input|1\.234/.test(JSON.stringify(t.events(k))))
 }
 for(const [name,args] of [['design_export',{format:'json',action:'download_requested'}],['result_copy',{action:'copy_resolved'}]]){
   t.w.PE5.track(name,{tool_id:'llc',...args});assert.equal(t.events(name).length,1)
   t.w.PE5.track(name,{tool_id:'ipc2221',result_state:'warning',...args})
   assert.equal(t.events(name).length,1,'warning must not count as successful export')
 }
 const pair={tool_id:'pe-benchmark',design_a:'navitas-crps-4500w',design_b:'PMP41017'}
 for(const change of [{design_a:''},{design_b:undefined},{design_a:'CRPS 4.5 kW'},{design_b:pair.design_a},{tool_id:'loss'}]){
   t.w.PE5.track('compare_select',{...pair,...change})
 }
 assert.equal(t.events('compare_select').length,0)
 t.w.PE5.track('compare_select',{...pair,name:'private'})
 assert.equal(t.events('compare_select').length,1)
 assert(!JSON.stringify(t.events('compare_select')).includes('private'))
 const share=run(host+'/#/loss~YWJj')
 assert.equal(share.w.location.hash,'#/loss')
 assert.equal(share.w.PE5.take().code,'YWJj')
 assert.equal(share.w.PE5.take(),null)
 share.w.PE5.view('loss')
 assert(!JSON.stringify(share.events('page_view')).includes('YWJj'))
 for(const query of ['utm_source=seo&utm_medium=pseo&utm_campaign=llc-loss-100khz-1kw','utm_source=rogue&utm_medium=social','utm_source=threads&utm_medium=social&utm_medium=foo']){
   const old=run(host+'/?'+query+'#/loss')
   old.w.PE5.view('loss')
   assert.equal(old.events('page_view')[0].page_location,host+'/#/loss')
 }
 const w=run(host+'/wca/?private=1#wca=c2VjcmV0',{page:true})
 assert.equal(w.events('page_view').length,1);assert.equal(w.events('tool_open').length,1)
 assert.equal(w.events('page_view')[0].page_location,host+'/wca/');assert.equal(w.events('page_view')[0].tool_id,'wca')
 w.w.PE5.track('calc_run',{tool_id:'wca',action:'manual',result_state:'valid',vin:12.5})
 assert.equal(w.events('calc_run').length,1);assert.equal(w.events('calc_run')[0].tool_id,'wca')
 assert(!/private|c2VjcmV0|12\.5|vin/.test(JSON.stringify(['page_view','tool_open','calc_run'].map(w.events))))
 assert.equal(w.w.location.hash,'#wca=c2VjcmV0','the page still reads its own share link')
 const c=run(host+'/tools/llc-gain-q02/',{article:{tool:'llc',slug:'llc-gain-q02'}})
 assert.equal(c.events('page_view').length,1)
 const click={target:{closest(v){return v==='a'?{hasAttribute:k=>k==='data-open',getAttribute:()=>'/?preset=llc-gain-q02#/llc',closest:()=>null}:null}}}
 c.hooks.click({...click,isTrusted:false});assert.equal(c.events('pseo_cta_click').length,0)
 c.hooks.click({...click,isTrusted:true});assert.equal(c.events('pseo_cta_click').length,1)
 console.log('PASS VM event policy, route deduplication and trusted CTA, share scrubbing, campaign allowlist and QA eligibility (mock gate, no SDK)')
}
