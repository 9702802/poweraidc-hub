/* PE.LAB project files v2. Only numeric settings and known option codes may be shared. */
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
// Freeze the eight V5 v1 wire layouts. Never infer legacy positions from today's DOM.
const v1Fields={
 'gate-drive':'q v f n',
 ipc2221:'mode_calc mode_layer th unit_th i unit_i w unit_w t unit_t',
 efficiency:'mode_calc mode_out pout unit_pout pin unit_pin eta unit_eta target unit_target',
 pcb:'length width thick layers I temp gap fs didt',
 magnetics:'L N Ae ipk irms dI fs len area temp Blim kd vol xfmr_vin xfmr_fs xfmr_Ae xfmr_N xfmr_Ns xfmr_duty xfmr_Blim',
 semiconductor:'V I Irms fs R par duty tr tf Qg Vg Eoss Err dead Vrev Id Tcase Rth alpha Tref Tjlim',
 control:'vin L cap esr load fs gain z1 z2 p1 p2',
 animation:'top duty phi four phase'
}
const exact=(s,keys)=>Object.keys(s).length===keys.length&&keys.every(k=>Object.hasOwn(s,k))
function fieldKey(e){
 const d=e.dataset
 if(d.k)return (e.closest('#eng-transformer')?'xfmr_':'')+d.k
 return d.value||(d.unit?'unit_'+d.unit:d.mode?'mode_'+d.mode:e.id.replace(/^anim-/,''))
}
function bindings(r){
 const c=controls(r),keys=v1Fields[r].split(' ')
 const fields=Object.fromEntries(c.map(e=>[fieldKey(e),e]))
 if(c.length!==keys.length||!exact(fields,keys))throw Error('Missing, duplicate or unknown control')
 return Object.entries(fields)
}
function fits(fields,s){
 return exact(s,fields.map(([k])=>k))&&fields.every(([k,e])=>{
   const v=s[k]
   if(e.tagName==='SELECT')return [...e.options].some(o=>o.value===v)
   if(e.type==='checkbox')return typeof v==='boolean'
   if(!Number.isFinite(v))return false
   const a=e.cloneNode();a.value=v;return value(a)===v
 })
}
const generic={
 get(r){
   const c=bindings(r)
   if(view(r).querySelector('.eng-error,.pe-int-result [role=alert]')||c.some(([,e])=>value(e)===null))return null
   return Object.fromEntries(c.map(([k,e])=>[k,value(e)]))
 },
 set(r,s){
   const c=bindings(r)
   if(!fits(c,s))return false
   for(const [k,e] of c){
     if(e.type==='checkbox')e.checked=s[k];else e.value=s[k]
     if(e.dataset.unit)e.dataset.previous=e.value
   }
   for(const [,e] of c)e.dispatchEvent(new Event('input',{bubbles:true}))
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
const protectedModel=r=>r==='ipc2221'||r==='buck-design'
function snapshot(r){
 try{
   const a=api(r),s=a?.get(r)
   if(!safe(s)||r==='pe-benchmark'&&!s.a)return null
   const rows=a.summary(r).filter(x=>Array.isArray(x)&&x[0]&&x[1]!==undefined)
   if(!rows.length)return null
   if(protectedModel(r)){
     const model=window.PELabIntegrated?.outputFor?.(r)
     if(!model||rows.length!==(r==='ipc2221'?6:8)||rows.some(([k,v])=>!k||!v?.trim()))return null
     return {s,rows,model}
   }
   return {s,rows}
 }catch{return null}
}
// Read the same accepted adapter and the corresponding rendered domain flag.
function resultState(r,data){
 if(!data)return 'invalid'
 if(!['loss','llc','buck-design','gate-drive','ipc2221','efficiency','pcb'].includes(r))return 'unassessed'
 const panel=view(r)
 if(!panel||!data.rows.length)return 'unassessed'
 // A missed efficiency target is a valid computed deficit. Zero output has a separate caveat.
 if(r==='efficiency'&&data.s.pout===0)return 'warning'
 if(protectedModel(r))return data.model?.status||'invalid'
 if(r==='loss'&&!Number.isInteger(data.s.n))return 'unassessed'
 if(!data.rows.every(row=>typeof row[1]==='string'&&row[1].trim()&&!/NaN|Infinity|∞|超出數值範圍/.test(row[1])))return 'unassessed'
 if(!/\d/.test(data.rows[0][1]))return 'unassessed'
 return 'valid'
}
function norm(v){
 return JSON.stringify(v,(k,x)=>x&&typeof x==='object'?Object.fromEntries(Object.entries(x).sort(([a],[b])=>a.localeCompare(b))):x)
}
function apply(r,s){
 let old,write
 try{
   s=settings(r,s,Object.hasOwn(v1Fields,r)&&Object.hasOwn(s,'f0')?1:2)
   const a=api(r)
   old=a.get(r)
   write=x=>r==='pe-benchmark'?a.set(x):a.set(r,x)
   if(write(s)&&norm(snapshot(r)?.s)===norm(s))return true
 }catch{}
 if(old)try{write(old)}catch{}
 return false
}
// Validate records without applying the backup to live calculators.
function settings(r,s,version){
 if(typeof r!=='string'||!has(r)||!safe(s)||![1,2].includes(version))throw Error()
 if(Object.hasOwn(v1Fields,r)){
   if(version===1){
     const keys=v1Fields[r].split(' ')
     if(!exact(s,keys.map((_,i)=>'f'+i)))throw Error()
     s=Object.fromEntries(keys.map((k,i)=>[k,s['f'+i]]))
   }
   if(!fits(bindings(r),s))throw Error()
   if(r==='gate-drive')window.PELabIntegrated.gateDrive(s.q*1e-9,s.v,s.f*1000,s.n)
   if(r==='pcb'&&s.gap/s.width>.2)throw Error()
   if(r==='animation'&&s.top==='forward'&&s.duty>50)throw Error()
 }else if(r==='pe-lab'){
   if(typeof s.id!=='string'||typeof s.view!=='string'||![...$('x-model').options].some(o=>o.value===s.id))throw Error()
   const model=Object.hasOwn(window.Lab47,s.id)?window.Lab47[s.id]:null
   if(model){
     const fields=model.fields(t), switches=model.switches?.(t)||[]
     if(!exact(s,['id','view',...fields.map(f=>f[0]),...switches.map(f=>f[0])])||
        fields.some(([k,,,min,max])=>!Number.isFinite(s[k])||s[k]<min||s[k]>max)||
        switches.some(([k,,opts])=>!opts.some(([x])=>x===s[k])))throw Error()
   }else{
     const keys=['vin','d','fs','l','r']
     if(s.id==='sepic')keys.push('l2')
     if(['flyback','forward'].includes(s.id))keys.push('n')
     if(typeof s.lock!=='boolean'||!exact(s,['id','view','lock',...keys])||!keys.every(k=>Number.isFinite(s[k])))throw Error()
   }
 }else if(r==='aidc'){
   const keys=['railV','spares','lvR',...Array.from(view(r).querySelectorAll('[data-field]'),e=>e.dataset.field)]
   if(!exact(s,['tab','path',...keys])||!keys.every(k=>Number.isFinite(s[k]))||typeof s.tab!=='string'||typeof s.path!=='string')throw Error()
 }else if(r==='pe-benchmark'){
   const keys=['a','b','topology','vendor','tech','power']
   if(!exact(s,['measured',...keys])||typeof s.measured!=='boolean'||!s.a||s.a===s.b||!keys.every(k=>typeof s[k]==='string'))throw Error()
 }else if(r==='selector'){
   if(!fits(controls(r).map(e=>[fieldKey(e),e]),s)||s.vmin>s.vmax)throw Error()
 }else{
   const keys=r==='buck-design'?['vin','vout','i','fs','l','c','esr']:
     r==='loss'?['n','irms','rd','es','qg','vg','freq','mag','other','pout']:
     s.mode==='cr'?['vbus','fs','cr','irms']:s.mode==='zvs'?['vbus','qoss','cstray','iedge','td']:['lm','lr','cr','q','fn']
   const extra=r==='loss'?['active','otherCase']:r==='llc'&&['cr','zvs'].includes(s.mode)?['mode']:[]
   if(!exact(s,keys.concat(extra))||!keys.every(k=>Number.isFinite(s[k])))throw Error()
   if(r==='loss'&&(![0,1].includes(s.active)||!s.otherCase||!exact(s.otherCase,keys)||!keys.every(k=>Number.isFinite(s.otherCase[k]))))throw Error()
   if(r==='buck-design')window.PELabIntegrated.buckSteadyState({vin:s.vin,vout:s.vout,fsw:s.fs*1000,inductance:s.l*1e-6,capacitance:s.c*1e-6,esr:s.esr*1e-3,iout:s.i})
 }
 return s
}
const legacyStore='pe.lab.projects.v1',store='pe.lab.projects.v2',limit=60
const newId=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('')
const pack=projects=>({version:2,projects})
const validDate=d=>typeof d==='string'&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString()===d
function parseRecords(v,allowEmpty=false){
 if(!v||![1,2].includes(v.version)||!Array.isArray(v.projects)||(!allowEmpty&&!v.projects.length)||v.projects.length>limit)throw Error()
 const ids=new Set()
 return v.projects.map(p=>{
   const old=v.version===1
   if(!p||typeof p.name!=='string'||!p.name.trim()||p.name.length>72||
      !exact(p,['name','r','s',...(!old||Object.hasOwn(p,'date')?['date']:[]),...(!old?['id']:[])])||
      ((!old||Object.hasOwn(p,'date'))&&!validDate(p.date)))throw Error()
   const id=old?newId():p.id
   if(typeof id!=='string'||!/^[0-9a-f]{32}$/.test(id)||ids.has(id))throw Error()
   ids.add(id)
   return {id,name:p.name,date:p.date??new Date().toISOString(),r:p.r,s:settings(p.r,p.s,v.version)}
 })
}
const originals=new WeakMap()
function library(){
 try{
   let raw=localStorage.getItem(store)
   const old=raw===null?localStorage.getItem(legacyStore):null
   const v=raw===null?{version:1,projects:old===null?[]:JSON.parse(old)}:JSON.parse(raw)
   if(raw!==null&&v.version!==2)throw Error()
   const list=parseRecords(v,true)
   if(old!==null){
     // Keep v1 intact. A failed write cannot remove the only recoverable copy.
     if(localStorage.getItem(store)!==null||localStorage.getItem(legacyStore)!==old)throw Error()
     raw=JSON.stringify(pack(list));localStorage.setItem(store,raw)
   }
   originals.set(list,raw)
   return list
 }catch{return null}
}
function save(list,next){
 try{
   if(!list||next.length>limit||localStorage.getItem(store)!==originals.get(list))return false
   parseRecords(pack(next),true)
   localStorage.setItem(store,JSON.stringify(pack(next)))
   return true
 }catch{return false}
}
function merge(list,v){
 const records=parseRecords(v),all=[...list],add=[]
 for(const [i,p] of records.entries()){
   if(v.version===1){
     if(all.some(x=>x.r===p.r&&x.name===p.name&&(!v.projects[i].date||x.date===p.date)&&norm(x.s)===norm(p.s)))continue
   }else{
     const prior=all.find(x=>x.id===p.id)
     if(prior){
       if(norm(prior)!==norm(p))throw Error('conflict')
       continue
     }
   }
   all.push(p);add.push(p)
 }
 if(all.length>limit)throw Error('limit')
 return add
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
const storageError=t('無法存取、儲存空間已滿或設計清單有變動。請重新開啟或下載備份。','Storage unavailable, full or changed. Reopen the list or download a backup.')
let dialogModel=null
function show(label,body,actions,data){
 dialogModel=data?.model?data:null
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
 let url,a,request
 try{
  url=URL.createObjectURL(new Blob([text],{type:type+';charset=utf-8'}))
  a=document.createElement('a');a.href=url;a.download=name
  a.addEventListener('click',e=>{request=e},{once:true})
  document.body.append(a);a.click()
  if(!request||request.defaultPrevented)throw Error()
  return true
 }catch{error(failed);return false}
 finally{a?.remove();if(url)setTimeout(()=>URL.revokeObjectURL(url),60000)}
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
 const actions={recover:()=>{
   try{
     const raw=localStorage.getItem(store),old=localStorage.getItem(legacyStore)
     if(raw===null&&old===null)throw Error()
     download('PELAB_recovery.json',raw??('{"version":1,"projects":'+old+'}'))
   }catch{error(storageError)}
 },paste:pasted,save:()=>saveDialog(),import:()=>$('v5-file').click(),backup:()=>{
   if(!list?.length)return
   if(download('PELAB_projects.json',JSON.stringify(pack(list),null,2)))track('design_export',{format:'json',scope:'library',action:'download_requested'})
 }}
 const items=(list||[]).map((p,i)=>{
   actions['load'+i]=()=>restore(p,'local')
   actions['del'+i]=()=>{
     if(!confirm(t('刪除此設計？','Delete this design?')+' '+p.name))return
     if(!save(list,list.filter(x=>x.id!==p.id)))return error(storageError)
     if(active?.id===p.id)active=null
     manager()
   }
   return '<div class="v5-file"><strong>'+esc(p.name)+'</strong><small>'+title[p.r]+' · '+esc(new Date(p.date).toLocaleString())+'</small>'+row(btn('load'+i,t('開啟','Open'),true)+btn('del'+i,t('刪除','Delete')))+'</div>'
 }).join('')
 show(t('我的設計','My designs'),'<p>'+t('設計只保留在此瀏覽器。更換裝置或清除資料前，請先備份。','Saved only in this browser. Back up before switching devices or clearing storage.')+'</p><details><summary>'+t('貼上分享連結或參數碼','Paste a link or code')+'</summary><textarea id="v5-code" aria-label="Link" rows="2"></textarea>'+btn('paste',t('載入','Load'))+'</details>'+row((has(route())?btn('save',t('儲存目前設計','Save current'),true):'')+btn('import',t('匯入','Import'))+(list?.length?btn('backup',t('備份全部','Back up all')):list?'':btn('recover',t('下載原始資料','Download raw data'))))+'<input hidden id="v5-file" type="file" accept=".json,application/json">'+(items||'<p>'+(list?t('進入電路實驗、設計計算或資料庫後，按「儲存」建立第一個專案。','Open a lab or calculator and choose Save to create a project.'):storageError)+'</p>'),actions)
 $('v5-file').onchange=async e=>{
   const file=e.target.files[0];if(!file)return
   try{
     if(file.size>800000)throw Error()
     const v=JSON.parse(await file.text())
     if(!list)return error(storageError)
     const additions=merge(list,v)
     if(!additions.length)return error(t('已存在相同的設計，未重複匯入。','Matching designs already exist. Nothing added.'))
     if(!save(list,[...additions,...list]))return error(storageError)
     manager()
     if(additions.length<v.projects.length)error(t('已略過相同的設計。','Skipped matching designs.'))
   }catch(e){
     error(e.message==='conflict'?t('相同識別碼的內容不同，整批未匯入。','Conflicting design ID. Nothing imported.'):
       e.message==='limit'?t('最多儲存 60 個設計，整批未匯入。','Limit of 60 designs. Nothing imported.'):failed)
   }
 }
}
const today=()=>new Date().toISOString().slice(0,10)
// No numeric result in settings files or share codes. Restore recalculates the model.
const example=t('僅供教學示例，禁止作為設計簽核依據','Educational example only. Do not use for design approval.')
function modelLines(data){
 const m=data.model
 if(!m)return []
 const status=m.status==='warning'?example:t('模型範圍內初估，仍須實測驗證','In-model estimate. Verify by measurement.')
 return [title[m.route]+' · '+m.version+' · '+status,
   ...(m.warning?[m.warning,m.reasons.join(' / ')]:[]),...m.notes]
}
function modelNotice(data){
 if(!data.model)return ''
 return '<section class="pe-model" style="border:2px solid currentColor;padding:10px;overflow-wrap:anywhere;break-inside:avoid"><strong>'+
   modelLines(data).map(esc).join('<br>')+'</strong></section>'
}
function fresh(r,data){
 if(!protectedModel(r))return true
 const now=snapshot(r)
 if(r===route()&&now&&norm(now)===norm(data))return true
 if(dlg.open)dlg.close()
 dlg.replaceChildren()
 toast(invalid)
 track('report_blocked',{tool_id:r,action:'no_snapshot'})
 return false
}
function currentDialog(){
 return !dlg.open||!dialogModel||fresh(dialogModel.model.route,dialogModel)
}
for(const event of ['input','change','pelab:route']){
 document.addEventListener(event,e=>{if(!dlg.contains(e.target))currentDialog()})
}
function saveDialog(){
 const r=route(),data=snapshot(r),list=library()
 if(!data){if(dlg.open)error(invalid);else toast(invalid);return}
 const updating=list?.find(p=>p.id===active?.id&&p.r===r&&norm(p)===norm(active))
 const submit=replace=>{
   if(!fresh(r,data))return
   const name=$('v5-name').value.trim()
   if(!name)return error(t('請輸入名稱','Enter a name'))
   const p={id:replace?updating.id:newId(),name,date:new Date().toISOString(),r,s:data.s}
   if(!list||!save(list,[p,...list.filter(x=>!replace||x.id!==p.id)]))return error(storageError)
   active=p;dlg.close();toast(t('已儲存到我的設計','Saved to My designs'));track('design_save',{tool_id:r})
 }
 show(t('儲存設計','Save design'),'<label>'+t('專案名稱','Project name')+'<input maxlength="72" id="v5-name" value="'+esc(updating?active.name:title[r]+' · '+today())+'"></label>'+row((updating?btn('replace',t('更新設計','Update'),true):'')+btn('save',t('另存新檔','Save new'),!updating)+btn('file',t('下載 JSON','Download JSON')))+modelNotice(data)+table(data.rows.slice(0,5)),{save:()=>submit(false),replace:()=>submit(true),file:()=>{
   if(!fresh(r,data))return
   const name=$('v5-name').value.trim()||title[r]
   const p=updating&&updating.name===name&&norm(updating.s)===norm(data.s)?updating:{id:newId(),name,r,s:data.s,date:new Date().toISOString()}
   if(download('PELAB_'+r+'.json',JSON.stringify(pack([p]),null,2)))track('design_export',{tool_id:r,format:'json',action:'download_requested'})
 }},data)
}
function encode(x){return btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(x)))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')}
function decode(code){return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(code.replaceAll('-','+').replaceAll('_','/')),x=>x.charCodeAt(0))))}
async function copy(s,done,check){
 if(!check())return
 const epoch=window.PE5?.epoch
 const field=$('v5-link')
 try{await navigator.clipboard.writeText(s);done(epoch===window.PE5?.epoch)}catch{
   if(!dlg.open||field!==$('v5-link')||!check())return
   const e=field;e.focus();e.select()
   let copied=false
   try{copied=document.execCommand?.('copy')}catch{}
   if(copied)done(epoch===window.PE5?.epoch)
   else error(t('已選取文字，請長按複製。','Text selected. Copy it manually.'))
 }
}
function share(){
 const r=route(),data=snapshot(r)
 if(!data)return toast(invalid)
 const fragment='#/'+r+'~'+encode({v:2,s:data.s})
 const local=location.protocol==='file:'||typeof window.offlineQuery!=='undefined'
 const url=local?fragment:location.origin+location.pathname+fragment
 const note=local?t('這是離線參數碼。另一份 V5.0 可在「我的設計」貼上，或用 JSON 備份。','Offline code. Paste in My designs on another V5.0 copy or use JSON.'):t('連結含完整參數，不含專案名稱。只有能開啟同一站址的人可以使用。','All parameters, no project name. Recipients need access to this site.')
 const done=measure=>{if(measure)track('design_share',{tool_id:r});dlg.close();toast(t('已複製','Copied'))}
 show(t('分享參數','Share settings'),modelNotice(data)+'<p>'+note+'</p><textarea id="v5-link" aria-label="Design" rows="4" readonly>'+esc(url)+'</textarea>'+row(btn('copy',t('複製','Copy'),true)+(navigator.share&&!local?btn('native',t('分享連結','Share link')):'')),{copy:()=>copy(url,done,()=>fresh(r,data)),native:async()=>{
   if(!fresh(r,data))return
   const epoch=window.PE5?.epoch
   try{await navigator.share({title:'PE.LAB · '+title[r],url});if(epoch===window.PE5?.epoch)track('design_share',{tool_id:r});dlg.close()}catch(e){if(e.name!=='AbortError')error(t('請改用複製','Use Copy instead.'))}
 }},data)
}
const units={vin:'V',vout:'V',vmin:'V',vmax:'V',vo:'V',power:'W',fs:'kHz',l:'µH',c:'µF',esr:'mΩ',i:'A',lm:'µH',lr:'µH',cr:'nF',irms:'A',rd:'mΩ',es:'µJ',qg:'nC',vg:'V',freq:'kHz',mag:'W',other:'W',pout:'W',vbus:'V',qoss:'nC',cstray:'pF',iedge:'A',td:'ns',railV:'V',loadKW:'kW',lvR:'mΩ'}
function inputs(r,s){
 if(api(r)===generic)return controls(r).map(e=>[e.closest('label')?.firstChild.textContent.trim()||e.labels?.[0]?.textContent||e.dataset.unit||e.id,s[fieldKey(e)]])
 if(r==='pe-lab')return [['ID',s.id]]
 const rows=(x,p='')=>Object.entries(x).filter(([k])=>!['active','otherCase'].includes(k)).map(([k,v])=>[p+k,String(v)+(units[k]?' '+units[k]:'')])
 if(r==='loss')return [...rows(s,(s.active?'B':'A')+' · '),...rows(s.otherCase,(s.active?'A':'B')+' · ')]
 return rows(s)
}
function report(){
 const r=route(),data=snapshot(r)
 if(!data){track('report_blocked',{tool_id:r,action:'no_snapshot'});return toast(invalid)}
 const result_state=resultState(r,data)
 const requested=(name,action,format)=>track(result_state==='warning'?'report_warning_action':name,{
  tool_id:r,result_state,format,action:result_state==='warning'&&format==='html'?'html_requested':action
 })
 const when=new Date().toLocaleString(),s=data.s
 const note=t('此為設計初估或公開參考資料。損耗以固定事件能量估算，LLC 採一階諧波近似，波形依各拓撲的簡化模型繪製。未涵蓋全部寄生效應、溫升、保護或安規。請以原廠文件及實測複核。','Preliminary estimates or public reference data. Losses assume fixed switching energy. LLC uses FHA. Topology waveforms use simplified models. Verify parasitics, temperature, protection and safety independently.')
 const results=t('計算與比較結果','Calculated results'),settings=t('輸入設定','Inputs')
 const extra=r==='loss'?'<p>'+t('當前方案','Active case')+' '+(s.active?'B':'A')+'</p>':''
 const inputRows=data.model?.inputs||inputs(r,s)
 const body=modelNotice(data)+extra+'<h2>'+results+'</h2>'+table(data.rows)+'<h2>'+settings+'</h2>'+table(inputRows)+'<p>'+note+'</p>'
 const warning=data.model?.status==='warning'
 const heading=title[r]+(warning?' · '+example:'')
 const html='<!DOCTYPE html><html lang="'+(en?'en':'zh-Hant')+'"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>PE.LAB · '+esc(heading)+'</title><style>body{font:15px/1.55 system-ui,sans-serif;max-width:760px;margin:auto;padding:5%;color:#142535}header{border-top:6px solid #ffc929;padding-top:18px}h2{font-size:18px;color:#136862}table{width:100%;border-collapse:collapse}td{border-bottom:1px solid #dde3ea;padding:6px;overflow-wrap:anywhere}td+td{text-align:right;font-weight:600}p{color:#496178}button{float:right;padding:9px}tr{break-inside:avoid}@media print{button{display:none}body{font-size:11pt;padding:0}}</style><header><button onclick="window.print()">'+t('列印 / 儲存 PDF','Print / PDF')+'</button>PE.LAB · V5.0 · '+esc(when)+'<h1>'+esc(heading)+'</h1></header>'+body+(warning?
   '<script>document.addEventListener("copy",function(e){if(!e.clipboardData||!String(getSelection()))return;e.preventDefault();e.clipboardData.setData("text/plain",document.querySelector(".pe-model").innerText+"\\n"+String(getSelection()))})</script>':'')+'</html>'
 show(warning?t('教學示例','Educational example'):t('設計報告','Design report'),'<p>'+title[r]+' · '+esc(when)+'</p>'+row(btn('download',warning?t('下載示例 HTML','Download example HTML'):t('下載 HTML 報告','Download HTML'),true)+btn('copy',warning?t('複製含警示結果','Copy with warnings'):t('複製結果','Copy results')))+'<textarea id="v5-link" aria-label="Results" rows="3" readonly hidden></textarea>'+body,{download:()=>{
   if(!fresh(r,data))return
   if(download('PELAB_'+r+(warning?'_EXAMPLE_':'_')+today()+'.html',html,'text/html'))requested('design_export','download_requested','html')
 },copy:()=>{
   if(!fresh(r,data))return
   const el=$('v5-link');el.hidden=false
   el.value=[title[r],...modelLines(data),...data.rows.map(x=>x.join('  ')),...(data.model?[settings,...inputRows.map(x=>x.join('  '))]:[])].join('\n')
   copy(el.value,measure=>{if(measure)requested('result_copy','copy_resolved');dlg.close();toast(t('結果已複製','Results copied'))},()=>fresh(r,data))
 }},data)
 track('report_open',{tool_id:r,result_state})
}
// Direct browser print and text selection also reach these results without Report.
document.addEventListener('copy',e=>{
 if(!currentDialog()){e.preventDefault();return}
 const r=route(),selection=window.getSelection()
 if(!protectedModel(r)||!selection?.rangeCount||selection.isCollapsed||e.target.closest?.('input,textarea'))return
 const range=selection.getRangeAt(0)
 const outputs=[view(r).querySelector('.pe-int-result'),$('v5-bar'),dlg.querySelector('table')]
 if(!outputs.some(n=>n&&range.intersectsNode(n)))return
 const data=snapshot(r)
 if(!data||data.model.status==='warning'){
   e.preventDefault()
   if(data)e.clipboardData?.setData('text/plain',[...modelLines(data),String(selection)].join('\n'))
 }
})
window.addEventListener('beforeprint',()=>{
 currentDialog()
 const r=route()
 if(!protectedModel(r))return
 const data=snapshot(r)
 $('pe-model-print')?.remove()
 const sheet=document.createElement('div')
 sheet.id='pe-model-print';sheet.dataset.noI18n=''
 sheet.innerHTML='<style>#pe-model-print{display:none}@media print{html,body{display:block!important;overflow:visible!important;height:auto!important;background:white!important}body>*:not(#pe-model-print),#v5-dlg{display:none!important}#pe-model-print{display:block!important;color:black;font:11pt/1.4 system-ui}#pe-model-print table{width:100%}#pe-model-print tr{break-inside:avoid}#pe-model-print td{color:black;text-align:left}}</style>'+
  '<h1>PE.LAB · '+title[r]+'</h1>'+(data?modelNotice(data)+table(data.rows)+'<h2>'+t('輸入設定','Inputs')+'</h2>'+table(data.model.inputs):esc(invalid))
 document.body.append(sheet)
})
window.addEventListener('afterprint',()=>$('pe-model-print')?.remove())
function pasted(){
 const m=/#\/([a-z0-9-]{1,24})~([a-zA-Z0-9_-]{1,8000})$/.exec($('v5-code').value.trim())
 if(!m)return error(failed)
 openCode({route:m[1],code:m[2]})
}
function openCode(x){
 try{const packet=decode(x.code);restore({r:x.route,s:settings(x.route,packet.s,packet.v)},'share')}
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
window.V5Projects={snapshot,apply,has,manager,resultState}
// The first route event may fire before this deferred file runs.
if(route())onRoute({detail:{route:route()}})
})()
