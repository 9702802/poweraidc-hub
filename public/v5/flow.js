/* Shared engineering workflows. No remote state and no input values in telemetry. */
(()=>{
'use strict';
const $=id=>document.getElementById(id);
const root=$('cl46'), sel=$('eng-selector'), rack=$('aidc');
if(!root||!window.PE5LabState||!sel||!rack||!window.PE5RackApply)return;
const t=(z,e)=>document.documentElement.dataset.lang==='en'?e:z;
const num=(v,n=5)=>Number.isFinite(v)?String(+v.toPrecision(n)):'—';
const all=(el,s)=>Array.from(el.querySelectorAll(s));
const event=(el,type='input')=>el.dispatchEvent(new Event(type,{bubbles:true}));
const track=(event,tool='pe-lab',data={})=>window.PE5?.track(event,{tool_id:tool,...data});
const labEvent=(name,data)=>track(name,'pe-lab',{topology_id:$('x-model').value,...data});
const topoNames=new Map(Array.from($('x-model').options,o=>[o.value,o.textContent]));
const fields=all(sel,'.eng-controls [data-k]');
const inBounds=(x,value)=>Number.isFinite(value)&&value>=+x.min&&value<=+x.max;
const selectState=()=>Object.fromEntries(fields.map(x=>[x.dataset.k,x.type==='checkbox'?x.checked:x.valueAsNumber]));
function validSpec(s){
 return fields.every(x=>x.type==='checkbox'?typeof s[x.dataset.k]==='boolean':inBounds(x,s[x.dataset.k]))&&s.vmin<=s.vmax;
}
const labState=()=>window.PE5LabState();
const adv=id=>Object.hasOwn(window.Lab47,id)?window.Lab47[id]:null;
function setLab(s){
 const id=s.id||$('x-model').value;
 if(!topoNames.has(id))return false;
 const model=adv(id),x={};
 if(model){
  for(const [k,,,lo,hi] of model.fields(t)){
   if(s[k]===undefined)continue;
   if(!Number.isFinite(s[k])||s[k]<lo||s[k]>hi)return false;
   x[k]=s[k];
  }
  for(const [k,,opts] of model.switches?.(t)||[]){
   if(s[k]===undefined)continue;
   if(!opts.some(o=>o[0]===s[k]))return false;
   x[k]=s[k];
  }
  if(id==='pfc'&&(x.bus??400)<=(x.vac??230)*Math.SQRT2)return false;
 }else{
  const bounds={vin:[1,800],d:[1,id==='forward'?50:95],fs:[1,5000],l:[.01,10000],l2:[.01,10000],r:[1e-10,1e14],n:[.05,10]};
  for(const [k,[lo,hi]] of Object.entries(bounds)){
   if(s[k]===undefined)continue;
   if(!Number.isFinite(s[k])||s[k]<lo||s[k]>hi)return false;
   x[k]=s[k];
  }
 }
 window.PE47load(id,x);
 if(!model&&s.lock===true){$('cl-lock').checked=true;event($('cl-lock'),'change')}
 const view=$(model?'x-view':'cl-trace');
 if(Array.from(view.options).some(o=>o.value===s.view)){view.value=s.view;event(view,'change')}
 return !!labState();
}
function get(route){
 if(route==='pe-lab')return labState();
 if(route==='selector'){const s=selectState();return validSpec(s)?s:null}
 if(route==='aidc'){
  const s=window.PE5RackState(), r=$('vf-resistance');
  if(!inBounds(r,r.valueAsNumber)||all(rack,'[data-field]').some(el=>!el.validity.valid)||s.limitC<=s.inletC||s.startV<=s.endV)return null;
  return {...s,lvR:r.valueAsNumber};
 }
 return null;
}
function set(route,s){
 if(!s||typeof s!=='object'||Array.isArray(s)||Object.values(s).some(v=>!['string','boolean','number'].includes(typeof v)))return false;
 if(route==='aidc'&&['path','tab'].some(k=>k in s&&typeof s[k]!=='string'))return false;
 if(route==='pe-lab'){
  if(s.id!==undefined&&!topoNames.has(s.id))return false;
  const before=labState(),ok=setLab(s);
  if(!ok&&before&&!labState())setLab(before);
  return ok;
 }
 if(route==='selector'){
  const p={...selectState(),...s};
  if(!validSpec(p))return false;
  for(const x of fields)x[x.type==='checkbox'?'checked':'value']=p[x.dataset.k];
  event(fields[0]);return true;
 }
 if(route==='aidc'){
  const r=$('vf-resistance');
  if(s.lvR!==undefined&&!inBounds(r,s.lvR))return false;
  if(!window.PE5RackApply(s))return false;
  if(s.lvR!==undefined)r.value=s.lvR;
  updateBus();return true;
 }
 return false;
}
function summary(route){
 const s=get(route);if(!s)return [];
 if(route==='selector')return [['Vin',s.vmin+' – '+s.vmax+(s.ac?' VAC':' VDC')],['Vo',s.vo+' V'],['Po',s.power+' W'],['Io',num(s.power/s.vo)+' A'],[t('候選架構','Candidates'),window.PELabEngineering.select(s).map(r=>topoNames.get(r.id)).join(' / ')]];
 if(route==='pe-lab'){
  const k=adv(s.id)?'x':'cl';
  return [[t('拓撲','Topology'),topoNames.get(s.id)],[t('工作模式','Mode'),$(k+'-mode').dataset.mode||$(k+'-mode').textContent],
   ...all($(k+'-fields'),'.cl-field').map(el=>[el.querySelector('label').textContent,num(el.querySelector('input').valueAsNumber,7)+' '+el.querySelector('.cl-edit span').textContent]),
   ...all($(k+'-metrics'),':scope > div').map(el=>[el.querySelector('small').textContent,el.querySelector('strong').textContent])];
 }
 const a=window.PEAIDC.solve(s),b=busPoint(a,s.railV,s.lvR);
 return [[t('供電路徑','Path'),rack.querySelector('[data-path="'+s.path+'"]').textContent],[t('核心負載','Core load'),s.loadKW+' kW'],['HVDC',a.busV+' V'],[t('整鏈效率（不含低壓線損）','Chain efficiency ex. LV wire'),num(a.efficiencyPct)+' %'],
  ...(s.path==='bypass'?[]:[[t('中間母線','Intermediate bus'),s.railV+' V'],[t('母線電流','Bus current'),num(b.i)+' A'],[t('低壓迴路','LV loop'),s.lvR+' mΩ'],[t('低壓線損（另計）','LV wire loss, separate'),num(b.w)+' W']])];
}

// Nominal conversion ratios are starting points. Actual output is solved by the lab.
function seed(id,s){
 const vin=s.ac&&id!=='pfc'?Math.ceil(Math.max(400,s.vmax*Math.SQRT2*1.1)):(s.vmin+s.vmax)/2;
 const n=s.vo/vin,r=s.vo**2/s.power;
 const x={id,vin,r};
 if(id==='pfc')return {id,vac:vin,bus:Math.ceil(Math.max(s.vo,400,s.vmax*Math.SQRT2*1.1)),power:s.power};
 if(id==='llc'||id==='clllc'){
  // At tuned, matched resonance a=Ns/Np, Q=Zr/Rac, Rac=8 Rdc/(π² a²).
  return {id,vin,n,fs:1e3/(2*Math.PI*Math.sqrt(20*50e-3)),q:20*Math.PI**2*n*n/(8*r)};
 }
 if(id==='dab')return {id,vin,vout:s.vo,n};
 if(id==='four'){
  const stepUp=n>1||n===1&&s.vmin<vin;
  x.vin=stepUp?s.vmin:s.vmax;
  x.region=stepUp?'boost':'buck';x.d=100*(stepUp?1-x.vin/s.vo:s.vo/x.vin);
 }else if(id==='boost')x.d=100*(1-1/n);
 else if(id==='sepic')x.d=100*n/(1+n);
 else if(id==='buck'||id==='flying')x.d=100*n;
 else if(id==='flyback'){x.n=n;x.d=50}
 else{x.n=(id==='halfbridge'?4:2)*n;if(id!=='psfb')x.d=50}
 return x;
}
function enhanceSelector(){
 for(const a of all(sel,'a[data-open-top]')){
  if(a.parentElement.classList.contains('vf-actions'))continue;
  const id=a.dataset.openTop,wrap=document.createElement('div');
  wrap.className='vf-actions';wrap.setAttribute('data-no-i18n','');
  a.before(wrap);wrap.append(a);
  const b=document.createElement('button');b.type='button';b.dataset.vfRun=id;
  b.textContent=t('帶入實驗室 →','Open lab →');wrap.prepend(b);
  b.onclick=()=>{
   const s=get('selector');if(!s)return;
   let ok=set('pe-lab',seed(id,s));
   if(!ok)set('pe-lab',{id});
   $('vf-hint').textContent=(ok?t('以選型規格建立起點，請依實際波形核對輸出。','Seeded from selection. Check the modeled output.'):t('規格超過模型範圍，已載入此架構的預設值。','Outside model range. Loaded topology defaults.'))+
    (id==='pfc'?t(' 前級母線需高於市電峰值。',' Bus must exceed peak line voltage.'):id==='dab'?t(' 相移仍採範例值。',' Phase shift uses an example value.'):'')+
    '  '+s.vmin+'–'+s.vmax+(s.ac?' VAC':' VDC')+' → '+s.vo+' V · '+s.power+' W';
   labEvent('topology_select',{source:'selector'});location.hash='/pe-lab';
  };
 }
}
sel.addEventListener('input',enhanceSelector);enhanceSelector();
const cases=[
 ['buck','48 → 12 V · 20 A',{vin:48,d:25,r:.6,fs:200,l:10}],
 ['boost','12 → 48 V · 120 W',{vin:12,d:75,r:19.2,l:47,fs:150}],
 ['llc','400 → 50 V · 1 kW',{vin:400,n:.125,fs:1e3/(2*Math.PI),q:Math.PI**2/64,lr:20,cr:50,lm:100}],
 ['psfb','400 → 48 V · 2 kW',{vin:400,phi:90,n:.24,r:1.152}],
 ['dab','400 ↔ 200 V · −30°',{vin:400,vout:200,n:.5,phi:-30}],
 ['pfc','230 VAC → 400 V · 1 kW',{vac:230,bus:400,power:1000,stage:'totem'}]
];
root.querySelector('.x-catalog').insertAdjacentHTML('afterend',
 '<div class="vf-strip"><select id="vf-case" aria-label="'+t('實驗案例','Lab presets')+'"><option value="">'+t('載入實驗案例','Load lab preset')+'</option>'+
 cases.map(([id,label],i)=>'<option value="'+i+'">'+topoNames.get(id)+' · '+label+'</option>').join('')+
 '</select><button id="vf-max">'+t('全螢幕波形','Full scope')+'</button><button id="vf-loss">'+t('損耗分析','Loss lab')+' →</button><button id="vf-bench">'+t('原廠比較','Designs')+' →</button></div><p id="vf-hint" role="status"></p>');
$('vf-case').onchange=e=>{
 if(e.target.value==='')return;
 const [id,label,data]=cases[+e.target.value];
 if(set('pe-lab',{id,...data})){
  $('vf-hint').textContent=topoNames.get(id)+' · '+label+t(' ｜ 理想工作點',' · Ideal operating point');
  labEvent('preset_loaded',{preset_id:id+'_lab'});labEvent('topology_select',{source:'preset'});
 }
 e.target.value='';
};
$('vf-bench').onclick=()=>{window.V5Bench.filter($('x-model').value);location.hash='/pe-benchmark'};
root.addEventListener('click',e=>{
 const b=e.target.closest('button,tr[data-row]');if(!b)return;
 if(b.dataset.quick||b.id==='x-reset')$('vf-hint').textContent='';
 if(b.dataset.quick)labEvent('topology_select',{source:'quick'});
 const row=b.closest('tr[data-row]');
 const mode=b.dataset.mode||row?.dataset.row||(b.dataset.preset!==undefined?'preset_'+b.dataset.preset:null);
 if(mode)labEvent('mode_change',{mode_id:mode});
 if(b.id==='x-csv')labEvent('waveform_export',{format:'csv'});
});
root.addEventListener('change',e=>{
 if(e.target.id==='x-model'){$('vf-hint').textContent='';labEvent('topology_select',{source:'catalog'})}
 if(e.target.id.startsWith('x-opt-')||e.target.id==='cl-lock')labEvent('mode_change',{mode_id:e.target.type==='checkbox'?(e.target.checked?'locked':'unlocked'):e.target.value});
});

// Transfer only comparable quantities. Current is always full-cycle RMS per switch.
function lossInputs(s){
 const id=s.id,model=adv(id),x={freq:s.fs};
 if(!model){
  const d=s.d/100,z=window.PE46.solve({...s,type:id,d,fs:s.fs*1000,l:s.l*1e-6,l2:s.l2*1e-6});
  const a=z.sample(0).iq,b=2*z.sample(d/2).iq-a;
  return {...x,pout:z.po,n:['buck2','boost2'].includes(id)?2:1,irms:Math.sqrt(d*(a*a+a*b+b*b)/3)};
 }
 const op=model.solve(s,t),m=op.metrics.map(v=>v[1]);
 if(id==='pfc')return {pout:s.power,...(s.control==='fixed'?x:{})};
 if(id==='llc'||id==='clllc'){
  // RMS of a sinusoid over each switch's half-cycle, with zeros in the other half.
  const irms=Math.hypot(op.sample(.25).idrv,op.sample(0).idrv)/2;
  const pout=id==='llc'?m[4]**2*8*s.q/(Math.PI**2*s.n**2*Math.sqrt(1000*s.lr/s.cr)):Math.abs(m[5]);
  return {...x,pout,n:4,irms};
 }
 if(id==='dab')return {...x,pout:Math.abs(m[0]),n:4,irms:m[1]/Math.SQRT2};
 return {...x,pout:m[1]};
}
$('loss').querySelector('.pe-heading').insertAdjacentHTML('afterend','<p id="vf-origin" data-no-i18n role="status"></p>');
$('loss').addEventListener('input',()=>{$('vf-origin').textContent=''});
$('vf-loss').onclick=()=>{
 const s=labState();if(!s){$('vf-hint').textContent=t('請先修正電路參數。','Check the circuit inputs.');return}
 const x=lossInputs(s);
 for(const k of Object.keys(x))x[k]=+x[k].toPrecision(9);
 const bad=Object.keys(x).filter(k=>!inBounds($(k+'-manual'),x[k]));
 if(bad.length||!window.V5Calc?.set('loss',x)){
  $('vf-hint').textContent=t('未傳送，請核對損耗頁可用範圍。','Transfer skipped. Check loss lab limits. ')+bad.map(k=>k+' '+$(k+'-manual').min+'–'+$(k+'-manual').max).join(' · ');return;
 }
 const notes=x.n?t('僅計驅動側主開關，忽略死區。','Main drive switches only. Dead time omitted.'):t('請另填每顆 RMS 與數量。','Specify per-device RMS and count.');
 $('vf-origin').textContent=t('已帶入 ','Imported from ')+topoNames.get(s.id)+' · '+num(x.pout)+' W'+(x.freq?' · '+num(x.freq)+' kHz':t(' · 變頻，請另填等效頻率',' · Variable frequency, enter an equivalent frequency'))+
  (x.n?' · '+x.n+' × '+num(x.irms)+' Arms':'')+' · '+notes+t(' 其餘沿用既有值，請核對元件與磁件資料。',' Check remaining device and magnetic assumptions.');
 labEvent('workflow_transfer',{target_tool:'loss'});location.hash='/loss';
};
$('vf-bench').addEventListener('click',()=>labEvent('workflow_transfer',{target_tool:'pe-benchmark'}));

// The live controls move to the top layer. iOS Safari needs no Fullscreen API.
const dlg=document.createElement('dialog');
dlg.id='vf-scope';dlg.setAttribute('aria-label',t('全螢幕波形','Full-screen scope'));
root.append(dlg);
let origin;
// Match the probe's coordinate system to the available display. Maintain readable
// glyphs and circular sample markers while expanding the distance between tracks.
function fitTrace(){
 if(!origin)return;
 const svg=dlg.querySelector('.cl-scope [role=img] svg');if(!svg)return;
 svg.setAttribute('preserveAspectRatio','none');
 const box=svg.getBoundingClientRect(),vb=svg.viewBox.baseVal;
 if(box.height&&box.width)svg.style.setProperty('--vf-ratio',String(box.width*vb.height/(box.height*vb.width)));
}
const watchSize=typeof ResizeObserver==='function'?new ResizeObserver(fitTrace):{
 observe:()=>window.addEventListener('resize',fitTrace),disconnect:()=>window.removeEventListener('resize',fitTrace)
};
const watchView=new MutationObserver(fitTrace);

function closeScope(){
 if(!origin)return;
 const {views,marker,trigger,button}=origin;
 watchSize.disconnect();watchView.disconnect();
 const svg=dlg.querySelector('.cl-scope [role=img] svg');
 svg?.removeAttribute('preserveAspectRatio');svg?.style.removeProperty('--vf-ratio');
 if(dlg.open&&dlg.close)dlg.close();else dlg.removeAttribute('open');
 marker.replaceWith(views);root.append(dlg);button.textContent=t('展開波形','Expand');origin=null;
 trigger?.focus({preventScroll:true});
}
function openScope(trigger){
 if(!labState()||origin)return;
 const views=root.querySelector('#'+($('base47').hidden?'advanced47':'base47')+' .cl-views');
 const marker=document.createComment('scope'),button=views.querySelector('.vf-expand');
 views.before(marker,dlg);dlg.append(views);origin={views,marker,trigger,button};
 button.textContent=t('× 關閉','× Close');
 if(dlg.showModal)dlg.showModal();else dlg.setAttribute('open','');
 const plot=views.querySelector('.cl-scope [role=img]');
 watchSize.observe(plot);watchView.observe(plot,{childList:true});fitTrace();
 button.focus({preventScroll:true});labEvent('scope_expand');
}
dlg.addEventListener('cancel',e=>{e.preventDefault();closeScope()});
document.addEventListener('pelab:route',closeScope);
for(const title of all(root,'.cl-scope .cl-line strong')){
 const b=document.createElement('button');
 b.type='button';b.className='vf-expand';b.textContent=t('展開波形','Expand');
 b.onclick=()=>origin?closeScope():openScope(b);
 title.replaceWith(b);
}
$('vf-max').onclick=e=>openScope(e.currentTarget);
const syncDisabled=()=>{
 const bad=!labState();
 $('vf-max').disabled=bad;$('vf-loss').disabled=bad;
};
for(const el of [$('cl-error'),$('x-error'),root])new MutationObserver(syncDisabled).observe(el,{attributes:true,attributeFilter:['hidden','data-topology-id']});

// Additional low-voltage loop only, reported separately from the HVDC loop.
const box=document.createElement('section');box.id='vf-bus';
rack.querySelector('.ax-tabs').after(box);
const rails=[48,50,51,54];
box.innerHTML='<div class="vf-wiring"><strong>'+t('機櫃母線試算','Rack bus study')+'</strong>'+
 '<label>'+t('核心負載','Core load')+' <select id="vf-load"><option value="">'+t('自訂','Custom')+'</option>'+[10,60,120].map(k=>'<option value="'+k+'">'+k+' kW</option>').join('')+'</select></label>'+
 '<label>'+t('低壓迴路','LV loop')+' <input id="vf-resistance" type="number" min="0" max="10" step="any" value="0.1" inputmode="decimal" required> mΩ</label></div>'+
 '<div id="vf-rails">'+rails.map(v=>'<button type="button" data-vf-rail="'+v+'"><b>'+v+' V</b><span></span><small></small><i></i></button>').join('')+'</div>'+
 '<p id="vf-trade" role="status"></p><details><summary>'+t('公開教學模型 · 低壓線損另計','Public teaching model · LV wiring loss separate')+'</summary><p>'+
 t('固定接收端電壓與各級效率，先由核心負載回推母線功率 P，再估 I = P/V、ΔV = IR、線損 = I²R。較高母線電壓可降低線損，也需重新核對元件耐壓、轉換比及保護。此處線損未加入下方 HVDC 整鏈效率。未模擬溫升、接觸電阻變化或動態，數值均為假設。','Use fixed receiving voltage and stage efficiencies. Work upstream from the core to estimate bus power P, I = P/V, ΔV = IR and I²R. Higher voltage lowers wiring loss but changes voltage stress, conversion ratio and protection requirements. LV losses are separate from HVDC chain results. Illustrative values omit heating, contact variation and transients.')+
 ' <a href="https://developer.nvidia.com/blog/building-the-800-vdc-ecosystem-for-efficient-scalable-ai-factories/" target="_blank" rel="noopener noreferrer">NVIDIA · 800 VDC ↗</a></p></details>';
function busPoint(a,v,r){
 const i=1000*a.stages[0].poutKW/v;
 return {i,w:i*i*r/1000,drop:i*r/1000};
}
function updateBus(){
 const s=window.PE5RackState(),r=$('vf-resistance'),note=$('vf-trade');
 box.hidden=!['overview','flow','compare'].includes(s.tab)||s.path==='bypass';
 if(box.hidden)return;
 $('vf-load').value=[10,60,120].includes(s.loadKW)?s.loadKW:'';
 try{
  const a=window.PEAIDC.solve(s),res=r.valueAsNumber;
  if(!inBounds(r,res))throw Error();
  const ref=busPoint(a,48,res),picked=busPoint(a,s.railV,res);
  $('vf-rails').hidden=false;
  for(const b of all(box,'[data-vf-rail]')){
   const v=+b.dataset.vfRail,p=busPoint(a,v,res);
   b.setAttribute('aria-pressed',String(v===s.railV));
   b.querySelector('span').textContent=num(p.i)+' A';
   b.querySelector('small').textContent=num(p.w)+' W';
   b.querySelector('i').style.width=(ref.w?100*p.w/ref.w:0)+'%';
  }
  note.textContent=num(s.loadKW)+' kW '+t('核心','core')+' · '+s.railV+' V · ΔV '+num(picked.drop,4)+' V · '+(s.railV===48?t('48 V 為比較基準','48 V baseline'):t('較 48 V 少 ','vs 48 V, saving ')+num(ref.w-picked.w,4)+' W')+
   (picked.drop>s.railV*.05?t(' ｜ 壓降超過 5%，請檢查假設。',' | Drop above 5%, check assumptions.'):'');
 }catch{
  $('vf-rails').hidden=true;note.textContent=t('請檢查負載、效率及低壓迴路電阻（0–10 mΩ）。','Check load, efficiencies and LV resistance (0–10 mΩ).');
 }
}
box.addEventListener('click',e=>{
 e.stopPropagation();
 const b=e.target.closest('[data-vf-rail]');if(!b)return;
 $('ax-rail').value=b.dataset.vfRail;event($('ax-rail'));track('aidc_bus_select','aidc',{bus_v:+b.dataset.vfRail});
});
$('vf-load').onchange=e=>{
 if(!e.target.value){
  const b=rack.querySelector('.ax-head [data-mob]');
  if(b.offsetWidth&&rack.dataset.edit!=='true')b.click();
  $('ax-loadKW').focus();return
 }
 $('ax-loadKW').value=e.target.value;event($('ax-loadKW'));track('preset_loaded','aidc',{preset_id:'rack_'+e.target.value});
};
$('vf-resistance').oninput=updateBus;
rack.addEventListener('click',e=>{if(e.target.closest('[data-action="reset"]')){$('vf-resistance').value=.1;updateBus()}});
window.PE5BusUpdate=updateBus;
window.V5Flow={get,set,summary};
updateBus();
})();
