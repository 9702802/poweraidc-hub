/* PE.LAB project files v1. Only numeric settings and known option codes may be shared. */
;(()=>{
'use strict'
const $=id=>document.getElementById(id),app=$('pelab-v2')
const en=document.documentElement.dataset.lang==='en', t=(z,e)=>en?e:z
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const track=(name,kv)=>window.PE5?.track(name,kv)
const title={'pe-lab':'Circuit Playground',aidc:'AIDC Explorer',selector:'Topology Selection','pe-benchmark':'Power Benchmark',loss:'Loss Breakdown Lab',llc:'LLC Design Lab','buck-design':'Buck Design',ipc2221:'IPC-2221',efficiency:'Efficiency',magnetics:'Magnetics',semiconductor:'Semiconductor',control:'Control Loop',pcb:'PCB Power','gate-drive':'Gate Drive',animation:'Circuit Animation'}
const has=r=>Object.hasOwn(title,r)
const route=()=>app.dataset.currentRoute
const view=r=>has(r)?app.querySelector('[data-pe-view="'+r+'"]'):null
const controls=r=>[...view(r).querySelectorAll('.eng-controls [data-k],.pe-int-form [data-value],.pe-int-form [data-unit],.pe-int-form [data-mode],#anim-top,#anim-duty,#anim-phi,#anim-four,#anim-phase')]
function value(e){
 if(e.type==='checkbox')return e.checked
 if(e.tagName==='SELECT')return e.value
 const n=e.valueAsNumber
 return Number.isFinite(n)&&e.validity.valid?n:null
}
const generic={
 get(r){
   const c=controls(r)
   if(!c.length||view(r).querySelector('.eng-error,.pe-int-result [role=alert]')||c.some(e=>value(e)===null))return null
   return Object.fromEntries(c.map((e,i)=>['f'+i,value(e)]))
 },
 set(r,s){
   const c=controls(r)
   if(!c.length||!c.every((e,i)=>{
     const v=s['f'+i]
     if(e.tagName==='SELECT')return [...e.options].some(o=>o.value===v)
     if(e.type==='checkbox')return typeof v==='boolean'
     if(!Number.isFinite(v))return false
     const a=e.cloneNode();a.value=v;return value(a)===v
   }))return false
   for(const [i,e] of c.entries()){
     if(e.type==='checkbox')e.checked=s['f'+i];else e.value=s['f'+i]
     if(e.dataset.unit)e.dataset.previous=e.value
   }
   for(const e of c)e.dispatchEvent(new Event('input',{bubbles:true}))
   return !!generic.get(r)
 },
 summary(r){
   if(r==='animation')return [['Topology',$('anim-top').selectedOptions[0]?.textContent],['State',$('anim-state').textContent]]
   return [...view(r).querySelectorAll('.eng-metrics>div,.pe-int-metrics>div')].map(n=>['small','strong'].map(s=>n.querySelector(s)?.textContent||''))
 }
}
function api(r){
 if(['pe-lab','selector','aidc'].includes(r))return window.V5Flow
 if(['loss','llc','buck-design'].includes(r))return window.V5Calc
 if(r==='pe-benchmark')return window.V5Bench
 return has(r)?generic:null
}
function safe(s,depth=0){
 if(!s||typeof s!=='object'||Array.isArray(s)||Object.getPrototypeOf(s)!==Object.prototype||!Object.keys(s).length||Object.keys(s).length>100)return false
 return Object.entries(s).every(([k,v])=>/^[a-zA-Z][a-zA-Z0-9_]{0,35}$/.test(k)&&!(k in Object.prototype)&&k!=='prototype'&&
  (typeof v==='boolean'||(Number.isFinite(v)&&Math.abs(v)<=1e18)||(typeof v==='string'&&/^[a-zA-Z0-9. /_+%-]{0,70}$/.test(v))||(k==='otherCase'&&!depth&&safe(v,1))))
}
function snapshot(r){
 try{
   const a=api(r),s=a?.get(r)
   if(!safe(s)||r==='pe-benchmark'&&!s.a)return null
   const rows=a.summary(r).filter(x=>Array.isArray(x)&&x[0]&&x[1]!==undefined)
   if(!rows.length)return null
   return {s,rows}
 }catch{return null}
}
function norm(v){
 return JSON.stringify(v,(k,x)=>x&&typeof x==='object'?Object.fromEntries(Object.entries(x).sort(([a],[b])=>a.localeCompare(b))):x)
}
function apply(r,s){
 if(!has(r)||!safe(s))return false
 const a=api(r),old=a.get(r),write=x=>r==='pe-benchmark'?a.set(x):a.set(r,x)
 try{
   if(write(s)&&norm(snapshot(r)?.s)===norm(s))return true
 }catch{}
 if(old)try{write(old)}catch{}
 return false
}
const store='pe.lab.projects.v1',limit=60
const library=()=>{
 try{const v=JSON.parse(localStorage.getItem(store)||'[]')
 if(Array.isArray(v)&&v.every(p=>p&&typeof p.name==='string'&&typeof p.date==='string'&&has(p.r)&&safe(p.s)))return v}catch{}
 return null
}
const save=list=>{
 try{if(list.length<=limit){localStorage.setItem(store,JSON.stringify(list));return true}}catch{}
 return false
}
const dlg=document.createElement('dialog'),notice=document.createElement('div')
dlg.id='v5-dlg';dlg.setAttribute('aria-labelledby','v5-dtitle');notice.id='v5-toast';notice.hidden=true;notice.setAttribute('role','status')
for(const el of [dlg,notice]){el.dataset.noI18n='';app.append(el)}
let timer
function toast(s){notice.dataset.at=location.hash;clearTimeout(timer);notice.textContent=s;notice.hidden=false;timer=setTimeout(()=>notice.hidden=true,4000)}
const btn=(k,text,solid=false)=>'<button type="button" data-job="'+k+'"'+(solid?' class="v5-solid"':'')+'>'+esc(text)+'</button>'
const row=x=>'<div class="v5-row">'+x+'</div>'
const table=rows=>'<table><tbody>'+rows.map(([a,b])=>'<tr><td>'+esc(a)+'</td><td>'+esc(b)+'</td></tr>').join('')+'</tbody></table>'
const invalid=t('請先確認輸入範圍與計算結果。','Check the inputs and results first.')
const failed=t('無法讀取此版本或參數超出範圍。','Invalid version or out-of-range settings.')
const storageError=t('本機儲存空間無法使用或已滿，請改用下載。','Storage unavailable or full. Use Download.')
function show(label,body,actions){
 dlg.innerHTML='<header><h2 id="v5-dtitle">'+esc(label)+'</h2>'+btn('close','✕')+'</header>'+body+'<p role="alert" id="v5-error"></p>'
 dlg.querySelector('[data-job="close"]').setAttribute('aria-label',t('關閉','Close'))
 dlg.onclick=e=>{
   const k=e.target.closest('[data-job]')?.dataset.job
   if(k==='close'||e.target===dlg&&e.target.getBoundingClientRect().left>e.clientX)dlg.close()
   else if(k&&Object.hasOwn(actions,k))actions[k]()
 }
 if(!dlg.open)dlg.showModal()
 dlg.scrollTop=0
}
const error=s=>$('v5-error').textContent=s
function download(name,text,type='application/json'){
 const url=URL.createObjectURL(new Blob([text],{type:type+';charset=utf-8'}))
 const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove()
 setTimeout(()=>URL.revokeObjectURL(url),60000)
}
let active=null
function restore(p,from){
 if(!apply(p.r,p.s)){if(dlg.open)error(failed);else toast(failed);return}
 if(dlg.open)dlg.close()
 active=from==='local'?p:null
 if(location.hash!=='#/'+p.r)location.hash='#/'+p.r
 else $('pe-workspace').scrollTop=0
 track('design_restore',{tool_id:p.r,source:from})
 toast(t('已還原設計參數','Design restored'))
 document.dispatchEvent(new Event('v5:refresh'))
}
function manager(){
 const list=library()
 const actions={paste:pasted,save:()=>saveDialog(),import:()=>$('v5-file').click(),backup:()=>{
   if(!list?.length)return
   download('PELAB_projects.json',JSON.stringify({version:1,projects:list},null,2))
   track('design_export',{format:'json'})
 }}
 const items=(list||[]).map((p,i)=>{
   actions['load'+i]=()=>restore(p,'local')
   actions['del'+i]=()=>{
     if(!confirm(t('刪除此設計？','Delete this design?')+' '+p.name))return
     if(!save(list.filter((_,j)=>j!==i)))return error(storageError)
     if(active?.date===p.date)active=null
     manager()
   }
   return '<div class="v5-file"><strong>'+esc(p.name)+'</strong><small>'+title[p.r]+' · '+esc(new Date(p.date).toLocaleString())+'</small>'+row(btn('load'+i,t('開啟','Open'),true)+btn('del'+i,t('刪除','Delete')))+'</div>'
 }).join('')
 show(t('我的設計','My designs'),'<p>'+t('設計只保留在此瀏覽器。更換裝置或清除資料前，請先備份。','Saved only in this browser. Back up before switching devices or clearing storage.')+'</p><details><summary>'+t('貼上分享連結或參數碼','Paste a link or code')+'</summary><textarea id="v5-code" aria-label="Link" rows="2"></textarea>'+btn('paste',t('載入','Load'))+'</details>'+row((has(route())?btn('save',t('儲存目前設計','Save current'),true):'')+btn('import',t('匯入','Import'))+(list?.length?btn('backup',t('備份全部','Back up all')):''))+'<input hidden id="v5-file" type="file" accept=".json,application/json">'+(items||'<p>'+(list?t('進入電路實驗、設計計算或資料庫後，按「儲存」建立第一個專案。','Open a lab or calculator and choose Save to create a project.'):storageError)+'</p>'),actions)
 $('v5-file').onchange=async e=>{
   const file=e.target.files[0];if(!file)return
   try{
     if(file.size>800000)throw Error()
     const v=JSON.parse(await file.text())
     if(v?.version!==1||!Array.isArray(v.projects)||!v.projects.length||v.projects.length>limit||!v.projects.every(p=>p&&has(p.r)&&typeof p.name==='string'&&p.name.trim()&&p.name.length<=72&&safe(p.s)))throw Error()
     const additions=v.projects.map(p=>({name:p.name,r:p.r,s:p.s,date:new Date().toISOString()}))
     if(!list||!save([...additions,...list]))return error(storageError)
     manager()
   }catch{error(failed)}
 }
}
const today=()=>new Date().toISOString().slice(0,10)
function saveDialog(){
 const r=route(),data=snapshot(r),list=library()
 if(!data){if(dlg.open)error(invalid);else toast(invalid);return}
 const idx=list?.findIndex(p=>p.r===r&&p.date===active?.date&&p.name===active.name)??-1
 const submit=replace=>{
   const name=$('v5-name').value.trim()
   if(!name)return error(t('請輸入名稱','Enter a name'))
   const p={name,date:new Date().toISOString(),r,s:data.s}
   if(!list||!save([p,...list.filter((_,i)=>!replace||idx!==i)]))return error(storageError)
   active=p;dlg.close();toast(t('已儲存到我的設計','Saved to My designs'));track('design_save',{tool_id:r})
 }
 show(t('儲存設計','Save design'),'<label>'+t('專案名稱','Project name')+'<input maxlength="72" id="v5-name" value="'+esc(idx>=0?active.name:title[r]+' · '+today())+'"></label>'+row((idx>=0?btn('replace',t('更新設計','Update'),true):'')+btn('save',t('另存新檔','Save new'),idx<0)+btn('file',t('下載 JSON','Download JSON')))+table(data.rows.slice(0,5)),{save:()=>submit(false),replace:()=>submit(true),file:()=>{
   download('PELAB_'+r+'.json',JSON.stringify({version:1,projects:[{name:$('v5-name').value.trim()||title[r],r,s:data.s}]},null,2));track('design_export',{tool_id:r,format:'json'})
 }})
}
function encode(x){return btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(x)))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')}
function decode(code){return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(code.replaceAll('-','+').replaceAll('_','/')),x=>x.charCodeAt(0))))}
async function copy(s,done){
 try{await navigator.clipboard.writeText(s);done()}catch{
   const e=$('v5-link');e.focus();e.select()
   if(document.execCommand?.('copy'))done()
   else error(t('已選取文字，請長按複製。','Text selected. Copy it manually.'))
 }
}
function share(){
 const r=route(),data=snapshot(r)
 if(!data)return toast(invalid)
 const fragment='#/'+r+'~'+encode({v:1,s:data.s})
 const local=location.protocol==='file:'||typeof window.offlineQuery!=='undefined'
 const url=local?fragment:location.origin+location.pathname+fragment
 const note=local?t('這是離線參數碼。另一份 V5.0 可在「我的設計」貼上，或用 JSON 備份。','Offline code. Paste in My designs on another V5.0 copy or use JSON.'):t('連結含完整參數，不含專案名稱。只有能開啟同一站址的人可以使用。','All parameters, no project name. Recipients need access to this site.')
 const done=()=>{track('design_share',{tool_id:r});dlg.close();toast(t('已複製','Copied'))}
 show(t('分享參數','Share settings'),'<p>'+note+'</p><textarea id="v5-link" aria-label="Design" rows="4" readonly>'+esc(url)+'</textarea>'+row(btn('copy',t('複製','Copy'),true)+(navigator.share&&!local?btn('native',t('分享連結','Share link')):'')),{copy:()=>copy(url,done),native:async()=>{
   try{await navigator.share({title:'PE.LAB · '+title[r],url});track('design_share',{tool_id:r});dlg.close()}catch(e){if(e.name!=='AbortError')error(t('請改用複製','Use Copy instead.'))}
 }})
}
const units={vin:'V',vout:'V',vmin:'V',vmax:'V',vo:'V',power:'W',fs:'kHz',l:'µH',c:'µF',esr:'mΩ',i:'A',lm:'µH',lr:'µH',cr:'nF',irms:'A',rd:'mΩ',es:'µJ',qg:'nC',vg:'V',freq:'kHz',mag:'W',other:'W',pout:'W',vbus:'V',qoss:'nC',cstray:'pF',iedge:'A',td:'ns',railV:'V',loadKW:'kW',lvR:'mΩ'}
function inputs(r,s){
 if(api(r)===generic)return controls(r).map((e,i)=>[e.closest('label')?.firstChild.textContent.trim()||e.labels?.[0]?.textContent||e.dataset.unit||e.id,s['f'+i]])
 if(r==='pe-lab')return [['ID',s.id]]
 const rows=(x,p='')=>Object.entries(x).filter(([k])=>!['active','otherCase'].includes(k)).map(([k,v])=>[p+k,String(v)+(units[k]?' '+units[k]:'')])
 if(r==='loss')return [...rows(s,(s.active?'B':'A')+' · '),...rows(s.otherCase,(s.active?'A':'B')+' · ')]
 return rows(s)
}
function report(){
 const r=route(),data=snapshot(r)
 if(!data)return toast(invalid)
 const when=new Date().toLocaleString(),s=data.s
 const note=t('此為設計初估或公開參考資料。損耗以固定事件能量估算，LLC 採一階諧波近似，波形依各拓撲的簡化模型繪製。未涵蓋全部寄生效應、溫升、保護或安規。請以原廠文件及實測複核。','Preliminary estimates or public reference data. Losses assume fixed switching energy. LLC uses FHA. Topology waveforms use simplified models. Verify parasitics, temperature, protection and safety independently.')
 const results=t('計算與比較結果','Calculated results'),settings=t('輸入設定','Inputs')
 const extra=r==='loss'?'<p>'+t('當前方案','Active case')+' '+(s.active?'B':'A')+'</p>':''
 const body=extra+'<h2>'+results+'</h2>'+table(data.rows)+'<h2>'+settings+'</h2>'+table(inputs(r,s))+'<p>'+note+'</p>'
 const html='<!DOCTYPE html><html lang="'+(en?'en':'zh-Hant')+'"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>PE.LAB · '+title[r]+'</title><style>body{font:15px/1.55 system-ui,sans-serif;max-width:760px;margin:auto;padding:5%;color:#142535}header{border-top:6px solid #ffc929;padding-top:18px}h2{font-size:18px;color:#136862}table{width:100%;border-collapse:collapse}td{border-bottom:1px solid #dde3ea;padding:6px;overflow-wrap:anywhere}td+td{text-align:right;font-weight:600}p{color:#496178}button{float:right;padding:9px}tr{break-inside:avoid}@media print{button{display:none}body{font-size:11pt;padding:0}}</style><header><button onclick="window.print()">'+t('列印 / 儲存 PDF','Print / PDF')+'</button>PE.LAB · V5.0 · '+esc(when)+'<h1>'+title[r]+'</h1></header>'+body+'</html>'
 show(t('設計報告','Design report'),'<p>'+title[r]+' · '+esc(when)+'</p>'+row(btn('download',t('下載 HTML 報告','Download HTML'),true)+btn('copy',t('複製結果','Copy results')))+'<textarea id="v5-link" aria-label="Results" rows="3" readonly hidden></textarea>'+body,{download:()=>{
   download('PELAB_'+r+'_'+today()+'.html',html,'text/html');track('design_export',{tool_id:r,format:'html'})
 },copy:()=>{
   const el=$('v5-link');el.hidden=false;el.value=[title[r],...data.rows.map(x=>x.join('  '))].join('\n')
   copy(el.value,()=>{track('result_copy',{tool_id:r});dlg.close();toast(t('結果已複製','Results copied'))})
 }})
}
function pasted(){
 const m=/#\/([a-z0-9-]{1,24})~([a-zA-Z0-9_-]{1,8000})$/.exec($('v5-code').value.trim())
 if(!m)return error(failed)
 openCode({route:m[1],code:m[2]})
}
function openCode(x){
 try{const packet=decode(x.code);if(packet.v!==1)throw Error();restore({r:x.route,s:packet.s},'share')}
 catch{if(dlg.open)error(failed);else toast(failed)}
}
$('v5-projects').onclick=manager
const actions=document.createElement('div');actions.id='v5-actions';actions.dataset.noI18n=''
actions.innerHTML=btn('save',t('儲存','Save'))+btn('share',t('分享','Share'))+btn('report',t('報告','Report'))
app.querySelector('.pe-workbar').append(actions)
actions.onclick=e=>{const k=e.target.closest('button')?.dataset.job;if(k)({save:saveDialog,share,report})[k]()}
// Share links must still open when a content blocker removes the analytics file.
function packetFromHash(){
 const h=location.hash
 if(!h.includes('~'))return null
 const m=/^#\/([a-z0-9-]{1,24})~([a-zA-Z0-9_-]{1,8000})$/.exec(h)
 // The router shows home for an unparsed code. restore() then navigates to the tool.
 try{history.replaceState(null,'',location.pathname+'#/home')}catch{}
 return m?{route:m[1],code:m[2]}:{error:true}
}
const onRoute=e=>{
 const r=e.detail.route;actions.hidden=!has(r)
 if(notice.dataset.at!==location.hash)notice.hidden=true
 const packet=window.PE5?window.PE5.take():packetFromHash()
 if(packet)openCode(packet)
}
document.addEventListener('pelab:route',onRoute)
window.V5Projects={snapshot,apply,has,manager}
// The first route event may fire before this deferred file runs.
if(route())onRoute({detail:{route:route()}})
})()
