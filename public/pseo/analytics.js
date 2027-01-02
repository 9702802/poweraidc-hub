/* PE.LAB V5 · optional, consent-first statistics. No tag on QA, local or preview. */
;(() => {
 'use strict'
 if(window.PE5)return
 const id='G-E1GDE74W1X',origin='https://poweraidc-hub.pages.dev'
 const tools=new Set(["home","pe-lab","topology","llc","loss","aidc","pe-benchmark","selector","animation","magnetics","semiconductor","control","pcb","archive","buck-design","ipc2221","efficiency","gate-drive"])
 const cases=new Set(["buck-24v-to-5v-10a","buck-48v-to-12v-20a","llc-capacitive-region-boundary","llc-cr-voltage-stress","llc-gain-q02","llc-gain-q04","llc-gain-q08","llc-loss-100khz-1kw","llc-loss-1mhz-1kw","llc-loss-200khz-1kw","llc-loss-500khz-1kw","llc-zvs-boundary-light-load"])
 const content=new Set(['article-examples',...[...tools].map(x=>'tool-'+x),...[...cases].flatMap(x=>['article-'+x,'preset-'+x])])
 const designs=new Set('PMP41017 PMP22951 PMP20978 PMP23591 TND6454 REF-3K3W-3LFC-PSU STDES-3KWTLCP navitas-crps-4500w TIDA-010054 PMP21277 PMP21278 PMP10799 ISL6740EVAL3Z EVLACF01UC65 EVLVIPGAN65WP PMP40586'.split(' '))
 const target=slug=>cases.has(slug)?(slug.startsWith('buck-')?'buck-design':slug.startsWith('llc-loss-')?'loss':'llc'):''
 const events=new Set('pseo_cta_click entry_click tool_open preset_loaded calc_run result_copy compare_select datasheet_click scroll_75 topology_select mode_change waveform_export design_export design_share design_save design_restore step_open scope_expand workflow_transfer aidc_bus_select report_open report_blocked report_warning_action'.split(' '))
 const q=new URLSearchParams(location.search),qa=q.get('qa')
 let internal=(qa!==null&&qa!=='0')||q.getAll('qa').length>1,shared=null
 try{
   if(!internal&&qa==='0')localStorage.setItem('pelab.qa','0')
   if(internal)localStorage.setItem('pelab.qa','1')
   internal=internal||localStorage.getItem('pelab.qa')==='1'
 }catch{internal=true}
 function takeShare(){
   const h=location.hash
   if(!h.includes('~'))return null
   const m=/^#\/([a-z0-9-]{1,24})~([a-zA-Z0-9_-]{1,8000})$/.exec(h)
   try{history.replaceState(null,'',location.pathname+'#/'+(m&&tools.has(m[1])?m[1]:'home'))}catch{internal=true}
   return m&&tools.has(m[1])?{route:m[1],code:m[2]}:{error:true}
 }
 shared=takeShare()
 window.addEventListener('hashchange',()=>{const next=takeShare();if(next)shared=next})
 const b=document.body?.dataset
 const reading=["/weekly/","/weekly/2026-12-21/","/daily/2026-12-15-terawulf-rack-cooling-design-basis/","/daily/2026-12-16-navitas-xfab-sic-wafer-capacity/","/daily/2026-12-17-infineon-desat-eicedriver/"]
 for(const path of reading)content.add('article-'+path.slice(1,-1).replace('/','-'))
 const pagePaths=new Set(['/','/wca/',...['examples',...cases].map(s=>'/tools/'+s+'/'),...reading])
 // Future public articles are measured only when matching the build-authored canonical OG URL.
 const canonical=document.querySelector('meta[property="og:url"]')?.content
 if(canonical===origin+location.pathname&&/^\/(?:daily|weekly)\/\d{4}-\d{2}-\d{2}(?:-[a-z0-9-]{1,120})?\/$/.test(location.pathname))pagePaths.add(location.pathname)
 const safePath=p=>pagePaths.has(p)?p:'/'
 const path=safePath(location.pathname)
 // Config and explicit events use only public catalog values. Never copy the raw URL or title.
 const campaign=new URLSearchParams(),one=k=>q.getAll(k).length===1?q.get(k):null
 const source=one('utm_source'),medium=one('utm_medium')
 const pair=[['threads','social'],['threads','organic_social'],['threads','post'],['pwa','homescreen'],['instagram','bio'],['m.facebook.com','referral']].some(([s,m])=>s===source&&m===medium)
 if(pair){
   campaign.set('utm_source',source);campaign.set('utm_medium',medium)
   if(source==='threads'){
     if(one('utm_campaign')==='pelab_threads_14d')campaign.set('utm_campaign','pelab_threads_14d')
     if(content.has(one('utm_content')))campaign.set('utm_content',one('utm_content'))
     if(one('utm_id')==='pelab_threads_14d')campaign.set('utm_id','pelab_threads_14d')
   }
 }
 const legacy=source==='seo'&&medium==='pseo'
 const preset=one('preset')||(legacy?one('utm_campaign'):null)
 let seen=false,props={},previous='',previousBare='',last='',ref=''
 try{
  const u=new URL(document.referrer)
  if(u.origin===origin)ref=origin+safePath(u.pathname)
  else if(['https://www.threads.net','https://threads.net','https://threads.com','https://www.threads.com',
    'https://l.threads.net','https://www.facebook.com','https://m.facebook.com','https://l.facebook.com',
    'https://instagram.com','https://l.instagram.com','https://www.instagram.com','https://www.google.com',
    'https://www.google.com.tw','https://www.bing.com','https://duckduckgo.com'].includes(u.origin))ref=u.origin+'/'
 }catch{}
 const start=origin+path+(campaign.toString()?'?'+campaign:'')
 const prod=!internal&&typeof window.offlineQuery==='undefined'&&location.origin===origin&&
   pagePaths.has(location.pathname)&&!document.querySelector('meta[name="pelab-local"]')
 const landingRef=ref
 const wasShare=!!shared&&!shared.error
 let navigated=false
 const gate=createGate()
 const labels={home:'首頁','pe-lab':'Circuit Playground',topology:'Topology Explorer',llc:'LLC Design Lab',loss:'Loss Breakdown Lab',aidc:'AIDC Explorer','pe-benchmark':'Power Benchmark',selector:'Topology Selection',animation:'Circuit Animation',magnetics:'Magnetics Design',semiconductor:'Semiconductor Lab',control:'Control Loop Lab',pcb:'PCB Power',archive:'快訊','buck-design':'Buck 穩態計算',ipc2221:'IPC-2221 溫升',efficiency:'效率與熱損','gate-drive':'閘極驅動功耗'}
 const validStates=['valid','warning','unassessed']
 const calcTools=new Set(['loss','llc','buck-design','gate-drive','ipc2221','efficiency','pcb','wca'])
 function track(name,kv={}){
   if(!gate.active||!events.has(name)||!kv||typeof kv!=='object')return
   const data={...props,page_location:previous||start,page_referrer:ref,measurement_version:'v5m2'}
   if(tools.has(kv.tool_id))data.tool_id=kv.tool_id
   if(tools.has(kv.entry))data.entry=kv.entry
   if(tools.has(kv.target_tool))data.target_tool=kv.target_tool
   if(cases.has(kv.preset_id))data.preset_id=kv.preset_id
   if(['html','json','csv'].includes(kv.format))data.format=kv.format
   if(['local','share','quick','catalog','preset','selector'].includes(kv.source))data.op_source=kv.source
   if(['landing','preset','in_app','share'].includes(kv.entry_kind))data.entry_kind=kv.entry_kind
   if(['lead','footer'].includes(kv.placement))data.placement=kv.placement
   if(['tank','cr','zvs'].includes(kv.mode))data.mode=kv.mode
   if(validStates.includes(kv.result_state))data.result_state=kv.result_state
   if(['manual','preset_button','download_requested','copy_resolved','html_requested','no_snapshot'].includes(kv.action))data.action=kv.action
   if(name==='calc_run'&&(!calcTools.has(kv.tool_id)||kv.tool_id!==last||data.result_state!=='valid'||!['manual','preset_button'].includes(data.action)))return
   if(name==='design_export'){
     if(!['html','json'].includes(data.format)||data.action!=='download_requested'||data.result_state==='warning')return
     data.export_scope=kv.scope==='library'?'library':'design'
     if(data.export_scope==='library')delete data.tool_id
   }
   if(name==='result_copy'&&(data.action!=='copy_resolved'||data.result_state==='warning'))return
   if(name==='compare_select'){
     if(kv.tool_id!=='pe-benchmark'||!designs.has(kv.design_a)||!designs.has(kv.design_b)||kv.design_a===kv.design_b)return
     data.design_a=kv.design_a;data.design_b=kv.design_b
   }
   if(name==='pseo_cta_click'&&(!data.placement||!data.target_tool||target(data.slug)!==data.target_tool))return
   gate.emit(name,data)
 }
 function view(route,type='tool'){
   if(last===route||type==='tool'&&!tools.has(route))return
   if(type!=='tool'&&!(type==='pseo'&&(cases.has(route)||route==='examples'))&&!(type==='article'&&route==='article')&&!(type==='wca'&&route==='wca'))return
   if(last)navigated=true
   if(type==='tool')props={page_type:['home','archive'].includes(route)?route:'tool',tool_id:route}
   if(type==='article')props={page_type:'article'}
   // Separate page, no hash route. Its share link (#wca=…) and inputs never leave the page.
   if(type==='wca')props={page_type:'tool',tool_id:'wca'}
   const title=type==='tool'?labels[route]:type==='pseo'?route:type==='wca'?'WCA 最差工況分析':path
   props.page_title=title+' | PE.LAB'
   last=route;seen=false
   if(gate.active)present(!navigated,true)
 }
 function present(first,entry){
   const isTool=tools.has(last)&&!['pseo','article'].includes(props.page_type)
   const hash=isTool?'#/'+last:''
   const url=(first?start:origin+path)+hash
   if(previousBare)ref=previousBare
   gate.emit('page_view',{...props,measurement_version:'v5m2',send_to:id,page_location:url,page_referrer:ref})
   previous=url;previousBare=origin+path+hash
   if(entry&&props.page_type==='tool')track('tool_open',{entry_kind:first?(wasShare?'share':target(preset)===last?'preset':'landing'):'in_app'})
 }
 function init(page_type,tool_id,preset_id,slug){
   if(last||page_type!=='pseo'||preset_id!==slug||!(cases.has(slug)||slug==='examples')||path!=='/tools/'+slug+'/')return
   props={page_type,slug}
   if(cases.has(slug)){props.preset_id=slug;props.tool_id=target(slug)}
   view(slug,page_type)
 }
 window.PE5={track,view,prod,get active(){return gate.active},get epoch(){return gate.epoch},take:()=>{const s=shared;shared=null;return s}}
 window.NoteEvents={init,track}
 gate.start()
 if(b?.slug)init('pseo',b.tool,b.slug,b.slug)
 else if(location.pathname==='/wca/')view('wca','wca')
 else if(!document.getElementById('pelab-v2'))view('article','article')
 document.addEventListener('click',e=>{
   const a=e.target.closest('a');if(!a||!e.isTrusted)return
   if(a.hasAttribute('data-open')&&cases.has(props.slug)){
     const expected='/?preset='+props.slug+'#/'+target(props.slug)
     if(a.getAttribute('href')===expected)track('pseo_cta_click',{target_tool:target(props.slug),placement:a.closest('.run')?'footer':'lead'})
   }
   if(a.hasAttribute('data-sheet'))track('datasheet_click')
   if(a.closest('.v5-entries'))track('entry_click',{entry:a.hash.slice(2)})
   if(a.closest('#pe-benchmark')&&a.protocol==='https:')track('datasheet_click')
 },true)
 function scroll(el){
   if(!gate.active)return
   const range=el.scrollHeight-el.clientHeight
   if(!seen&&range>0&&el.scrollTop/range>=.75){seen=true;track('scroll_75')}
 }
 document.getElementById('pe-workspace')?.addEventListener('scroll',e=>scroll(e.target),{passive:true})
 window.addEventListener('scroll',()=>scroll(document.documentElement),{passive:true})
 // Basic consent. The SDK lives in a separate, disposable document with no
 // app history, form fields, incoming referrer, query string or share hash.
 // The public page never exposes gtag/dataLayer and never queues opted-out events.
 function createGate(){
   const key='pelab.analytics.v1', qaKey='pelab.qa'
   // A denial-only fallback protects a stale grant when a browser stops
   // accepting storage writes. There is no cookie until that failure occurs.
   const blocked='pelab_analytics_stop'
   const veto=()=>String(document.cookie||'').split(';').some(v=>v.trim()===blocked+'=1')
   function signal(deny){
     try{document.cookie=blocked+'='+(deny?'1':'')+'; Max-Age='+(deny?'31536000':'0')+'; Path=/; SameSite=Strict'}catch{}
   }
   let run=null,epoch=0,choice='',broken=false,suspended=false,opened=false,paint=()=>{}
   function read(){
     try{
       if(veto())return 'deny'
       const saved=localStorage.getItem(key)
       return saved==='allow'||saved==='deny'?saved:''
     }catch{broken=true;return ''}
   }
   function permitted(){
     if(!prod||broken||suspended||window.top!==window||navigator.onLine===false||
        typeof window.offlineQuery!=='undefined'||document.querySelector('meta[name="pelab-local"]'))return false
     try{return localStorage.getItem(qaKey)!=='1'&&read()==='allow'}
     catch{broken=true;return false}
   }
   function clearCookies(){
     // Restrict deletion to the first-party GA cookies used here.
     for(const name of ['_ga','_ga_'+id.slice(2)]){
       for(const attr of ['','; Domain='+location.hostname]){
         try{document.cookie=name+'=; Path=/; Max-Age=0; SameSite=Lax'+attr}catch{}
       }
     }
   }
   function changed(){
     epoch++
     document.dispatchEvent(new CustomEvent('pelab:measurement'))
   }
   function stop(){
     if(!run)return
     const old=run
     run=null
     old.waiting.length=0
     try{
       const ctx=old.frame.contentWindow
       ctx['ga-disable-'+id]=true
       // The tag holds events for a few seconds and flushes them when its document goes
       // away, whatever ga-disable says. Close its exits unless this is a normal page leave.
       if(!suspended||read()!=='allow'){
         ctx.navigator.sendBeacon=()=>true
         ctx.fetch=()=>new Promise(()=>{})
         ctx.XMLHttpRequest=function(){throw Error('measurement stopped')}
       }
       if(ctx.dataLayer)ctx.dataLayer.length=0
     }catch{}
     old.frame.remove()
     changed()
   }
   function active(){
     if(run&&!permitted()){stop();paint()}
     return !!run
   }
   function emit(name,data){
     if(!active())return
     if(run.send)run.send('event',name,data)
     else if(run.waiting.length<100)run.waiting.push([name,data])
   }
   function begin(){
     if(run||!permitted())return
     // If persisted grants are readable but storage can no longer be written,
     // do not start a session that the visitor cannot reliably revoke.
     try{
       localStorage.setItem(key+'.probe','1')
       localStorage.removeItem(key+'.probe')
       if(!permitted())return
     }catch{broken=true;return}
     const frame=document.createElement('iframe')
     const current=run={frame,waiting:[],send:null}
     frame.hidden=true
     frame.title='PE.LAB · GA4'
     frame.setAttribute('aria-hidden','true')
     frame.referrerPolicy='no-referrer'
     frame.src='/pseo/measurement/'
     const fail=()=>{if(run===current){stop();paint()}}
     frame.onerror=fail
     frame.onload=()=>{
       if(run!==current)return
       try{
         const ctx=frame.contentWindow,doc=ctx.document
         if(!permitted()||ctx.location.href!==origin+'/pseo/measurement/'||doc.referrer||
            !doc.querySelector('meta[name="pelab-measurement"]')||current.send)return fail()
         const queue=ctx.dataLayer=[]
         const send=ctx.gtag=current.send=function(){if(run===current)queue.push(arguments)}
         send('consent','default',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'})
         send('consent','update',{analytics_storage:'granted'})
         send('set','ads_data_redaction',true)
         // The property's own tag set-up runs on 'js', before 'config' is read. Without these
         // defaults it sends an extra page_view for this empty document.
         send('set',{send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,
           allow_enhanced_conversions:false,cookie_domain:'none'})
         send('js',new Date())
         const page=current.waiting.find(x=>x[0]==='page_view')?.[1]
         send('config',id,{send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,
           allow_enhanced_conversions:false,cookie_domain:'none',page_location:page?.page_location||origin+path,
           page_referrer:page?.page_referrer||'',page_title:page?.page_title||'PE.LAB'})
         for(const [name,data] of current.waiting)send('event',name,data)
         current.waiting.length=0
         const script=doc.createElement('script')
         script.async=true
         script.referrerPolicy='no-referrer'
         script.onerror=fail
         script.src='https://www.googletagmanager.com/gtag/js?id='+id
         doc.head.append(script)
       }catch{fail()}
     }
     document.body.append(frame)
     changed()
     // Opt-in starts at the current page. Never replay a previous tool entry.
     previous='';previousBare='';ref=navigated?'':landingRef
     seen=false
     if(last)present(!navigated,false)
   }
   function sync(){
     choice=read()
     if(choice==='allow'&&permitted())begin()
     else stop()
     paint()
   }
   function choose(value){
     if(value==='deny')stop()
     else if(run)return
     broken=false
     try{
       if(value==='allow'&&veto())signal(false)
       localStorage.setItem(key,value)
       if(read()!==value)throw Error()
     }catch{
       broken=true
       signal(true)
       try{localStorage.removeItem(key)}catch{}
     }
     if(value==='deny'||broken){
       stop();clearCookies()
       try{const c=new BroadcastChannel(key);c.postMessage('stop');c.close()}catch{}
     }
     choice=broken?'':value
     opened=broken
     if(!broken&&value==='allow')begin()
     paint()
   }
   function panel(){
     if(!document.body?.append)return
     let saved
     try{saved=localStorage.getItem('pelab-lang')}catch{}
     const lang=[document.documentElement.dataset.lang,q.get('lang'),saved].find(x=>x==='en'||x==='zh')
     const en=lang?lang==='en':!/^zh/i.test(navigator.language||document.documentElement.lang)
     const t=(zh,eng)=>en?eng:zh
     const box=document.createElement('div')
     box.id='pe-consent'
     box.dataset.noI18n=''
     box.lang=en?'en':'zh-Hant'
     box.innerHTML=`<style>
       #pe-consent{position:fixed;right:max(10px,env(safe-area-inset-right));bottom:max(10px,env(safe-area-inset-bottom));z-index:1200;max-width:calc(100vw - 24px);font:14px/1.55 system-ui,sans-serif;color:#edf7ff;text-align:left;white-space:normal}
       #pe-consent *{box-sizing:border-box}
       #pe-consent [hidden]{display:none!important}
       #pe-consent .pc-card{width:364px;max-width:100%;max-height:75dvh;overflow:auto;background:#10202e;border:1px solid #476577;border-radius:12px;padding:16px;box-shadow:0 6px 24px #02081050}
       #pe-consent .pc-line{display:flex;align-items:center;justify-content:space-between;gap:8px}
       #pe-consent strong{font-size:16px;color:#f4f9fe}
       #pe-consent p{margin:8px 0 12px;color:#c9dce7;font:inherit;line-height:1.55}
       #pe-consent button{cursor:pointer;background:#152c3d;border:1px solid #578592;border-radius:8px;min-height:36px;padding:5px 11px;font:600 14px/1.3 system-ui,sans-serif;color:#e1f6ff}
       #pe-consent button:hover,#pe-consent button:focus-visible{outline:2px solid #ffda53;outline-offset:1px}
       #pe-consent button[data-choice]{flex:1;min-height:42px}
       #pe-consent .pc-close{background:transparent;border:none;font-size:18px}
       #pe-consent .pc-open{font-size:12px;min-height:32px;display:block;margin-left:auto}
       #pe-consent .pc-status{color:#7fede5;font-size:13px;display:block;margin:6px 0 12px}
       @media(max-width:850px){
         #pelab-v2 #v5-bar:not([hidden]){margin-inline-end:calc(86px + env(safe-area-inset-right));min-height:38px}
         body:has(#v5-bar:not([hidden])) #pe-consent:has(.pc-card[hidden]){bottom:max(3px,env(safe-area-inset-bottom));right:max(6px,env(safe-area-inset-right))}
       }
       @media print{#pe-consent{display:none!important}}
     </style><button type="button" class="pc-open" aria-controls="pc-panel">${t('隱私設定','Privacy')}</button>
     <div class="pc-card" id="pc-panel" role="region" aria-labelledby="pc-title">
       <div class="pc-line"><strong id="pc-title">${t('選用網站統計','Optional analytics')}</strong>
       <button type="button" class="pc-close" aria-label="${t('關閉設定','Close settings')}">×</button></div>
       <p>${t('同意後，Google Analytics 4 會使用 Cookie 統計頁面、導流來源和工具操作，不用於廣告。拒絕仍可使用所有工具。選擇保存在此瀏覽器，可從「隱私設定」隨時撤回。','With consent, Google Analytics 4 uses cookies to measure pages, referrals and tool actions. No ads. All tools work if you decline. Your choice stays in this browser. Withdraw anytime under Privacy.')}</p>
       <span class="pc-status" role="status"></span>
       <div class="pc-line"><button type="button" data-choice="deny"></button><button type="button" data-choice="allow">${t('同意統計','Allow analytics')}</button></div>
     </div>`
     const open=box.querySelector('.pc-open'),card=box.querySelector('.pc-card')
     const deny=box.querySelector('[data-choice=deny]'),allow=box.querySelector('[data-choice=allow]')
     paint=()=>{
       open.hidden=opened
       card.hidden=!opened
       open.setAttribute('aria-expanded',String(opened))
       deny.textContent=choice==='allow'?t('撤回同意','Withdraw'):t('拒絕','Decline')
       allow.hidden=choice==='allow'&&!broken
       box.querySelector('.pc-status').textContent=broken?t('無法儲存，統計保持關閉。','Storage unavailable. Analytics off.'):
         choice==='allow'?(run?t('已同意統計','Allowed'):t('已儲存同意，此頁統計未啟用。','Allowed, inactive on this page.')):
         choice==='deny'?t('已拒絕，統計關閉。','Declined. Analytics off.'):t('尚未選擇，統計關閉。','No choice yet. Analytics off.')
     }
     function toggle(value){opened=value;paint();(opened?deny:open).focus({preventScroll:true})}
     open.onclick=()=>toggle(true)
     box.querySelector('.pc-close').onclick=()=>toggle(false)
     box.onkeydown=e=>{if(e.key==='Escape')toggle(false)}
     for(const btn of [deny,allow])btn.onclick=e=>{
       if(!e.isTrusted)return
       choose(btn.dataset.choice)
       if(!opened)open.focus({preventScroll:true})
     }
     document.body.append(box)
   }
   function start(){
     choice=read()
     opened=!choice
     panel()
     // /wca/ switches language without a reload.
     document.addEventListener('pelab:lang',()=>{document.getElementById('pe-consent')?.remove();panel();paint()})
     if(typeof BroadcastChannel!=='undefined')try{
       const channel=new BroadcastChannel(key)
       channel.onmessage=e=>{if(e.data==='stop'&&!permitted()){stop();choice=read();paint()}}
     }catch{}
     window.addEventListener('storage',e=>{
       if(e.key===key||e.key===qaKey||e.key===null)sync()
     })
     window.addEventListener('offline',()=>{stop();paint()})
     window.addEventListener('online',sync)
     window.addEventListener('pagehide',()=>{suspended=true;stop()})
     window.addEventListener('pageshow',e=>{if(e.persisted){suspended=false;sync()}})
     document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')sync()})
     sync()
   }
   return {start,emit,get epoch(){return epoch},get active(){return active()}}
 }

})()
