/* PE.LAB measurement. All copies except the exact public origin use a memory-only queue. */
;(() => {
 'use strict'
 const id='G-E1GDE74W1X',origin='https://poweraidc-hub.pages.dev'
 const tags=new Set(['pseo_cta_click','entry_click','tool_open','preset_loaded','calc_run','result_copy','compare_select','datasheet_click','scroll_75','topology_select','mode_change','waveform_export','design_export','design_share','design_save','design_restore','step_open','scope_expand','workflow_transfer','aidc_bus_select'])
 const fields=['tool_id','preset_id','slug','page_type','topology_id','mode','mode_id','source','entry','action','format','side','vendor','target_tool','from_tool','to_tool','topology','design_id','case_id','design_a','design_b','route','variant']
 const ok=x=>typeof x==='string'&&/^[a-zA-Z0-9_.+-]{1,80}$/.test(x)
 const q=new URLSearchParams(location.search),qa=q.get('qa')
 let internal=qa==='1',shared=null
 try {
   if(qa==='1'||qa==='0')localStorage.setItem('pelab.qa',qa)
   internal=internal||localStorage.getItem('pelab.qa')==='1'
 } catch {}
 const prod=!internal&&typeof window.offlineQuery==='undefined'&&location.origin===origin&&!document.querySelector('meta[name="pelab-local"]')
 const queue=window.dataLayer=window.dataLayer||[]
 const gtag=window.gtag=function(){queue.push(arguments)}
 function takeShare() {
   const h=location.hash
   if(!h.includes('~'))return null
   const m=/^#\/([a-z0-9-]{1,24})~([a-zA-Z0-9_-]{1,8000})$/.exec(h)
   try{history.replaceState(null,'',location.pathname+'#/'+(m?m[1]:'home'))}catch{}
   return m?{route:m[1],code:m[2]}:{error:true}
 }
 shared=takeShare()
 window.addEventListener('hashchange',()=>{const next=takeShare();if(next)shared=next})
 let seen=false, props={}, previous='',last='',ref=''
 try{const u=new URL(document.referrer);if(/^https?:$/.test(u.protocol))ref=u.origin+(u.origin===location.origin?u.pathname:'/')}catch{}
 const campaign=new URLSearchParams()
 if(!['seo','pseo'].includes(q.get('utm_source'))&&q.get('utm_medium')!=='pseo'){
   for(const name of ['source','medium','campaign','term','content','id']){const v=q.get('utm_'+name);if(ok(v))campaign.set('utm_'+name,v)}
 }
 const start=origin+location.pathname+(campaign.toString()?'?'+campaign:'')
 gtag('js',new Date())
 gtag('config',id,{page_location:start,page_referrer:ref,send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,...(prod?{}:{debug_mode:true})})
 function track(name,kv={}) {
   if(!tags.has(name))return
   const data={...props,page_location:previous||start,page_referrer:ref}
   for(const k of fields)if(ok(kv[k]))data[k]=kv[k]
   if([48,50,51,54].includes(kv.bus_v))data.bus_v=kv.bus_v
   gtag('event',name,data)
 }
 function view(route,type='tool'){
   if(last===route)return
   const first=!last
   const url=(first?start:origin+location.pathname)+(type==='tool'?'#/'+route:'')
   if(type==='tool')props={page_type:['home','archive'].includes(route)?route:'tool',tool_id:route}
   if(previous)ref=previous
   gtag('event','page_view',{...props,send_to:id,page_location:url,page_title:document.title,page_referrer:ref})
   last=route;previous=url;seen=false
   if(type==='tool'&&props.page_type==='tool')track('tool_open',{source:first?(shared?'share':(q.has('preset')||q.get('utm_medium')==='pseo')?'case':'direct'):'site'})
 }
 const b=document.body?.dataset
 function init(page_type,tool_id,preset_id,slug) {
   if(last||![page_type,tool_id,preset_id,slug].every(ok))return
   props={page_type,tool_id,preset_id,slug};view(slug,page_type)
 }
 window.PE5={track,view,prod,take:()=>{const s=shared;shared=null;return s}}
 window.NoteEvents={init,track}
 if(b?.slug)init('pseo',b.tool,b.slug,b.slug)
 else if(!document.getElementById('pelab-v2'))view('article','article')
 if(prod){
   const tag=document.createElement('script')
   tag.async=true;tag.src='https://www.googletagmanager.com/gtag/js?id='+id
   document.head.append(tag)
 }
 document.addEventListener('click',e=>{
   const a=e.target.closest('a');if(!a)return
   if(a.hasAttribute('data-open'))track('pseo_cta_click')
   if(a.hasAttribute('data-sheet'))track('datasheet_click')
   if(a.closest('.v5-entries'))track('entry_click',{entry:a.hash.slice(2)})
   if(a.closest('#pe-benchmark')&&a.protocol==='https:')track('datasheet_click')
 },true)
 function scroll(el){
   const range=el.scrollHeight-el.clientHeight
   if(!seen&&range>0&&el.scrollTop/range>=.75){seen=true;track('scroll_75')}
 }
 document.getElementById('pe-workspace')?.addEventListener('scroll',e=>scroll(e.target),{passive:true})
 window.addEventListener('scroll',()=>scroll(document.documentElement),{passive:true})
})()
