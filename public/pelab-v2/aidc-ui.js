/* PE.LAB AIDC Explorer · V4.5 · standalone and Astro */
(function(){
'use strict';
const host = document.getElementById('aidc');
if(!host || host.dataset.booted) return;
host.dataset.booted='1';
const M=window.PEAIDC, refs=window.PEAIDCRefs.concat(window.PERackRefs), en=document.documentElement.dataset.lang==='en';
const T=(z,e)=>en?e:z;
const num=(v,d=2)=>v.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
const compact=v=>v>=1e3?num(v,0):num(v,v>=100?1:2);
const pct=v=>num(v,2)+'%';
const V=v=>Number(v.toFixed(4))+' V';
const $=s=>host.querySelector(s);
const all=s=>Array.from(host.querySelectorAll(s));
const tabs={overview:T('機櫃總覽','Rack'),flow:T('供電鏈路','Power flow'),compare:T('架構比較','Compare'),shelf:T('電源架','Power shelf'),bbu:T('電池備援','BBU'),pulse:T('GPU 動態','Transient'),cool:T('液冷','Cooling'),density:T('功率密度','Density'),cases:T('技術資料','Sources'),focus:T('熱門專題 (7)','Topics (7)')};
const paths={high:T('800 V 三級','800 V · 3 stages'),dc:T('400 V 三級','400 V · 3 stages'),direct:T('直供核心','Direct to core'),bypass:T('直降 12 V','Direct to 12 V')};
const units={loadKW:'kW',coreV:'V',loopMOhm:'mΩ',moduleKW:'kW',timeMs:'ms',startV:'V',endV:'V'};
const tones={line:'#a199f6',hv:'#51d8e5',bypass:'#51d8e5',ibc:'#629eff',vr:'#ffcf59',direct:'#ffcf59'};
const state={tab:'overview',path:'high',railV:M.defaults.railV,focus:'vr',filter:'all',spares:1};
const input={...M.defaults,moduleKW:3,reduction:10,timeMs:10,startV:48,endV:42,backupPct:95,capReduction:20};
const definitions={
 loadKW:[T('GPU 核心總負載','Aggregate core load'),.01,10000,.1],
 coreV:[T('核心電壓','Core voltage'),.1,2,.05],
 loopMOhm:[T('HVDC 迴路電阻','HVDC loop R'),0,1000,.5],
 hvPct:['HVDC → 48 V',1,100,.1], ibcPct:['48 V → 12 V',1,100,.1], vrPct:['12 V → Core',1,100,.1],
 directPct:['48 V → Core',1,100,.1], bypassPct:['800 V → 12 V',1,100,.1],
 moduleKW:[T('單顆額定輸出','Rated output'),.01,1000,.1],
 reduction:[T('模組降額','Derating'),0,99,.5],
 timeMs:[T('維持時間','Hold-up time'),.01,60000,1],
 startV:[T('電容起始電壓','Initial cap voltage'),.01,2000,1],
 endV:[T('電容截止電壓','Cutoff voltage'),.01,2000,1],
 backupPct:[T('放電效率','Discharge efficiency'),1,100,.1],
 capReduction:[T('容量折減','Capacitance loss'),0,99,.5]
};
const tools=window.PERackUI({host,T,M,en,refs,paths,tabs,state,definitions,input,units,num,compact,pct,V,$,all});
const symbol=(kind)=>'<span class="ax-icon ax-'+kind+'" aria-hidden="true"></span>';
const btn=(attr,label,cl='')=>`<button type="button" ${attr} class="${cl}">${label}</button>`;
function field(k,slider=false){
 const [label,min,max,step]=definitions[k],value=input[k];
 let trackMin=k==='loadKW'?0.1:70,trackMax=k==='loadKW'?150:100;
 return `<div class="ax-field ${slider?'ax-slider':''}" data-row="${k}"><label for="ax-${k}">${label}</label><div class="ax-input"><input type="number" step="${tools.whole.includes(k)?1:'any'}" id="ax-${k}" min="${min}" max="${max}" value="${value}" data-field="${k}" required><span>${units[k]??'%'}</span></div>${slider?`<input type="range" aria-label="${label}" min="${trackMin}" max="${trackMax}" step="${step}" value="${value}" data-slide="${k}">`:''}</div>`;
}
const fields=keys=>'<div class="ax-pair">'+keys.map(k=>field(k)).join('')+'</div>';
const chipGroup=(obj,action)=>Object.entries(obj).map(([k,v])=>btn(`data-${action}="${k}"`,v)).join('');
const metric=(label,value,unit='',cl='')=>`<div class="ax-metric ${cl}"><span>${label}</span><strong>${value} <small>${unit}</small></strong></div>`;
const info=(label,content)=>`<details class="ax-notes"><summary>${label}</summary><div>${content}</div></details>`;
const opt=(v,label)=>`<option value="${v}">${label}</option>`;
const content=`
<div class="ax-head"><h2><b>AIDC</b> <span>Explorer</span></h2>
${btn('data-mob aria-expanded="false" aria-controls="ax-settings"',T('調整參數','Inputs'),'rk-mob')}
<div class="ax-actions">
${btn('data-action="reset"',symbol('undo')+T('重設','Reset'))}
${btn('data-action="load"',T('載入設定','Load'))}${btn('data-action="save"',T('儲存設定','Save'))}
<input id="ax-file" type="file" hidden accept=".json,application/json">
${btn('data-action="csv"',symbol('download')+T('匯出 CSV','CSV'),'ax-primary')}</div></div>
<div class="ax-tabs" role="group" aria-label="AIDC">${chipGroup(tabs,'tab')}</div>
<div id="ax-msg" role="status" hidden></div>
<div class="ax-layout">
 <div class="ax-main">
  <div class="ax-panel ax-board">
   <div class="ax-paths" role="group" aria-label="${T('路徑','Power path')}">${chipGroup(paths,'path')}</div>
   <div class="ax-scene"><div id="ax-nodes"></div><div id="ax-focus"></div></div>
   <div id="ax-kpi" aria-live="polite"></div>
  </div>
  <div id="ax-status" role="alert" hidden></div>
  <section id="ax-flow" class="ax-view"><div class="ax-panel ax-pad" id="ax-loss"></div></section>
  <section id="ax-compare" class="ax-view" hidden></section>
  <section id="ax-work" class="ax-view" hidden></section>
  <div id="ax-limits">${info(T('計算方式與適用範圍','Equations and scope'),T('由核心往上游回推，各級 Pin = Pout / η。母線電壓固定於接收端，電源端電壓 = 母線電壓 + I × R。線損僅計第一級前方 HVDC 往返電阻，整鏈效率 = 核心總功率 / 電源端輸入。各級採固定效率，未含 AC 整流、其他 IT 負載、冷卻、低壓配電與瞬態。400 V 指兩端電壓 400 V，與極間 800 V 的 ±400 V 系統不同。核心電流為同電壓各軌加總，不能用作單一接頭規格。','Work upstream from the core using Pin = Pout / η. Bus voltage is held at the receiving end. Source voltage = bus voltage + I × R. Only the incoming HVDC pair has wiring losses. End-to-end efficiency = core power / source power. Fixed stage efficiencies exclude rectification, other IT loads, cooling, low-voltage wiring and transients. The 400 V option means 400 V across the conductors. A ±400 V pair has 800 V between poles. Core current sums all equal-voltage rails and does not describe one connector.'))}</div>
 </div>
 <aside id="ax-settings" class="ax-panel ax-settings">
  <div class="ax-row"><h3>${T('運作條件','Operating point')}</h3><span class="ax-muted">${T('假設值','Illustrative')}</span></div>
  ${field('loadKW',true)}
  ${fields(['coreV','loopMOhm'])}
  <label id="ax-rails" class="ax-row">${T('中間母線','Intermediate bus')}<select id="ax-rail">${M.railOptions.map(v=>opt(v,v+' V')).join('')}</select></label>
  <div id="ax-rail-detail"><small>${T('此處為固定母線。要看 50 V 隨電流變化，請切換到','Fixed bus. Explore current-dependent voltage in')}</small> <button type="button" data-droop>${T('下垂試算','Droop')} →</button></div>
  ${tools.controls({fields,field,btn,info})}
  <div class="ax-rule"></div>
  <h3>${T('各級轉換效率','Stage efficiency')}</h3>
  ${['hvPct','ibcPct','vrPct','directPct','bypassPct'].map(k=>field(k,true)).join('')}
  <p class="ax-muted">${T('數值可直接輸入。比較模式共用相同負載、迴路電阻與相同級別的效率。','Enter values directly. Comparison uses the same load, loop resistance and efficiencies for shared stages.')}</p>
  <div class="ax-rule"></div>
  ${btn('data-mob',T('查看結果','Show results'),'rk-mob')}
  <div class="ax-row ax-side-links"><a href="#/loss">${T('元件損耗','Loss lab')} →</a><a href="#/pe-benchmark">${T('原廠資料庫','Benchmarks')} →</a></div>
 </aside>
</div>
<section id="ax-cases" hidden></section><section id="ax-topics" hidden></section>`;
host.innerHTML=content;
tools.setup({metric,info,btn,switchTab,refresh,exportCSV,press,syncSlider});
const key=k=>$('#ax-'+k);
const showTopic=window.PETrends(key('topics'),en,topic=>{
 const read=k=>{
  const el=key(k);
  if(!el.checkValidity())throw Error(T('請檢查機櫃參數 ','Check rack input ')+definitions[k][0]);
  return el.valueAsNumber;
 };
 const used={high:['hv','ibc','vr'],dc:['hv','ibc','vr'],direct:['hv','direct'],bypass:['bypass','vr']}[state.path];
 const base={path:state.path,railV:state.railV,loadKW:read('loadKW'),coreV:read('coreV'),loopMOhm:read('loopMOhm')};
 for(const id of used)base[id+'Pct']=read(id+'Pct');
 const first=M.solve(base).stages[0];
 if(topic!=='plant')return {demandKW:first.poutKW};
 const flowLpm=read('flowLpm');
 if(read('limitC')<=read('inletC'))throw Error(T('請檢查液冷頁的進回液溫度','Check coolant temperatures'));
 const cold=window.PERack.cool({heatKW:first.pinKW,capturePct:read('capturePct'),flowLpm});
 return {flowLpm,liquidKW:cold.liquidKW};
});
let nextTopic;
function syncSlider(k){
 const s=$('[data-slide="'+k+'"]');if(!s)return;
 const n=key(k).valueAsNumber;
 if(!Number.isFinite(n)||!key(k).validity.valid)return;
 s.min=String(Math.min(k==='loadKW'?0.1:70,n));s.max=String(Math.max(k==='loadKW'?150:100,n));s.value=n;
 s.style.setProperty('--p',100*(+s.value-Number(s.min))/(s.max-s.min)+'%');
}
const idNames=()=>({line:T('HVDC 配電','HVDC feed'),hv:T('機櫃電源','Power shelf'),ibc:T('板端 IBC','Board IBC'),bypass:T('高壓 IBC','HV IBC'),vr:'GPU Core',direct:'GPU Core'});
const details=()=>({
 line:T('僅計 HVDC 供回線與接點的串聯電阻。','Only incoming HVDC conductors and contacts are included.'),
 hv:T('將高壓直流降至機櫃母線，可用 LLC 或相移全橋評估。','Steps the HVDC feed down to the rack bus. LLC and phase-shifted full bridge are candidate topologies.'),
 ibc:T('板端 IBC 將機櫃母線降至 12 V，供末端穩壓器使用。','The board IBC supplies a 12 V rail for the point-of-load regulator.'),
 bypass:T('高壓 IBC 直接輸出 12 V，需另查低壓大電流配電損耗。','The HV IBC feeds 12 V directly. Check the high-current output path separately.'),
 vr:T('多相 VRM 供應核心，顯示同電壓負載的合計電流。','Multiphase VRM output current is aggregated across equal-voltage loads.'),
 direct:T('略過 12 V 母線，整合調壓與變比級的效率。','Skips the 12 V bus. The assumed efficiency combines regulation and conversion.')
});
function segments(a){
 return [{id:'line',vin:a.sourceV,vout:a.busV,outA:a.lineA,lossW:a.wireW,pinKW:a.sourceKW,poutKW:a.stages[0].pinKW},...a.stages];
}
function drawNodes(a){
 const nodes=segments(a),names=idNames();
 if(!nodes.some(n=>n.id===state.focus))state.focus=nodes.at(-1).id;
 const id=nodes.map(n=>n.id).join('-');
 if(key('nodes').dataset.plan!==id){
  key('nodes').dataset.plan=id;
  key('nodes').innerHTML=nodes.map(({id})=>`<button class="ax-node" type="button" data-node="${id}"><span class="ax-name">${names[id]}</span><strong></strong><span class="ax-illustration"><img src="${window.PEAIDCArt(id)}" alt="" draggable="false"></span><span class="ax-amps"></span></button>`).join('');
  key('nodes').style.setProperty('--n',nodes.length);
 }
 for(const n of nodes){
  const b=$('[data-node="'+n.id+'"]');
  b.querySelector('strong').textContent=V(n.vout);b.querySelector('.ax-amps').textContent=compact(n.outA)+' A';
  b.setAttribute('aria-pressed',String(state.focus===n.id));
 }
 const x=nodes.find(s=>s.id===state.focus);
 key('focus').innerHTML=`<strong>${x.id==='vr'?'VRM':x.id==='direct'?T('直供級','Direct path'):names[x.id]} ${T('損耗','loss')} · ${num(x.lossW,2)} W</strong><span>${details()[x.id]}</span>`;
}
function panel(a){
 const sensitive=key('loss').querySelector('details')?.open;
 const nodes=segments(a),peak=nodes.reduce((p,s)=>s.lossW>p.lossW?s:p), total=a.lossW;
 const gains=a.stages.map(s=>{const eta=Math.min(100,s.etaPct+.5),b=M.solve({...getValues(),[s.id+'Pct']:eta});return {s,w:Math.max(0,(a.sourceKW-b.sourceKW)*1000),delta:eta-s.etaPct}}).sort((u,v)=>v.w-u.w);
 const label=s=>s.id==='line'?T('HVDC 線損','HVDC wiring'):s.vin+' → '+V(s.vout);
 key('kpi').innerHTML=metric(T('電源端輸入','Source input'),num(a.sourceKW,3),'kW')+metric(T('核心負載','Core load'),num(a.loadKW,2),'kW')+metric(T('整鏈效率','Efficiency'),num(a.efficiencyPct,2),'%','ax-cyan')+metric(T('總損耗','Total loss'),num(total,1),'W','ax-gold');
 key('loss').innerHTML=`<div class="ax-row"><h3>${T('損耗分布','Loss breakdown')}</h3><small>${T('電源端','Source')} ${num(a.sourceV,3)} V · ΔV ${num(a.dropV,3)} V</small></div>
 <div class="ax-stack">${nodes.map(s=>`<i style="width:${total?s.lossW/total*100:0}%;background:${tones[s.id]}"></i>`).join('')}</div>
 <div class="ax-table ax-loss-table"><div>${[T('功率級','Stage'),'Pin (kW)','Pout (kW)',T('損耗 (W)','Loss (W)'),T('占比','Share')].map(v=>'<span>'+v+'</span>').join('')}</div>${nodes.map(s=>`<div><span><i style="background:${tones[s.id]}"></i>${label(s)}</span><span>${num(s.pinKW,3)}</span><span>${num(s.poutKW,3)}</span><span>${num(s.lossW)}</span><span>${total?pct(100*s.lossW/total):'—'}</span></div>`).join('')}</div>
 ${total?`<p class="ax-tip">${T('最大損耗來自','Largest loss at')} <b>${label(peak)}</b> · ${num(peak.lossW,1)} W</p>`:''}
 ${info(T('各級效率提高後，可省下多少輸入功率？','Input power saved by improving each stage'),`<p>${T('每次只將一級效率提高 0.5 個百分點，最高到 100%。固定核心功率，連同上游轉換與配電損耗重新計算。','Increase one stage at a time by 0.5 percentage points, capped at 100%. Hold core power constant and recalculate all upstream and wiring losses.')}</p>${gains.map(({s,w,delta})=>`<div class="ax-row ax-gain"><span>${label(s)}</span><span>${pct(s.etaPct)} → ${pct(s.etaPct+delta)}</span><b>${num(w)} W</b></div>`).join('')}`)}`;
 if(sensitive)key('loss').querySelector('details').open=true;
}
function pathText(a){return [a.busV,...a.stages.map(s=>s.vout)].join(' → ')+' V';}
const pathsWith=p=>Object.keys(paths).map(path=>M.solve({...p,path}));
function compare(p){
 const list=pathsWith(p),limit=Math.max(...list.map(s=>s.lossW))||1;
 const threshold=p.ibcPct*p.vrPct/100,ratio=list[0].wireW;
 key('compare').innerHTML=`<div class="ax-panel ax-pad"><div class="ax-row"><h3>${T('相同負載下的總損耗','Loss at equal load')}</h3><small>${num(p.loadKW)} kW · ${num(p.loopMOhm)} mΩ</small></div>
 <div class="ax-rank">${list.map(a=>`<button type="button" data-choose="${a.path}" aria-pressed="${a.path===state.path}"><span><b>${pathText(a)}</b><em>${pct(a.efficiencyPct)}</em></span><div class="ax-compare-line"><div class="ax-stack">${segments(a).map(s=>`<i style="width:${100*s.lossW/limit}%;background:${tones[s.id]}"></i>`).join('')}</div><strong>${num(a.lossW,1)} W</strong></div><small>${T('輸入','Input')} ${num(a.sourceKW,3)} kW · ${num(a.lineA,2)} A　${T('轉換','Conversion')} ${num(a.conversionW)} W　${T('線損','Wiring')} ${num(a.wireW)} W</small></button>`).join('')}</div>
 <div class="ax-legend">${[['line',T('線損','Wiring')],['hv',T('高壓級','HV stage')],['ibc',T('中間級','IBC')],['vr',T('核心供電','Core supply')]].map(([k,n])=>`<span><i style="background:${tones[k]}"></i>${n}</span>`).join('')}</div></div>
 <div class="ax-panel ax-pad"><h3>${T('直供核心的效率門檻','Break-even efficiency for direct conversion')}</h3><p>${V(p.railV)} → 12 V → Core　${num(p.ibcPct)}% × ${num(p.vrPct)}% = <b class="ax-cyan">${pct(threshold)}</b></p><p class="ax-muted">${T('同一前級下，直供效率須高於此值才能降低整鏈損耗。若改為 400 V 配電，固定接收功率及迴路電阻，電流加倍，線損從','With a shared input stage, direct conversion saves power above this threshold. At the same receiving power and loop resistance, going to 400 V doubles the current and changes wiring loss from')} ${num(ratio)} W → ${num(list[1].wireW)} W${en?'.':'。'}</p></div>`;
}

function cases(){
 const groups={all:T('全部','All'),system:T('系統架構','Systems'),stage:T('轉換級','Conversion'),backup:T('備援','Backup'),rack:T('機櫃設計','Rack labs')};
 const demo=refs.find(x=>x.vendor==='Infineon');
 key('cases').innerHTML=`<div class="ax-panel ax-pad ax-evidence"><div><h3>${T('同一塊板，兩種效率','One board, two efficiency figures')}</h3><p>${T('Infineon 800 V 轉 12 V 參考板，兩個量測邊界只差驅動與控制輔源。切換負載，觀察這些功耗如何影響效率。','The Infineon 800 V to 12 V board was measured with and without gate-drive and control supplies. Switch the load to see the effect.')}</p>
 <a target="_blank" rel="noopener noreferrer" href="${demo.url}">Infineon · Fig. 18 ↗</a></div>
 <div><div class="ax-smalltabs">${btn('data-case="2"','≈ 2 kW')+btn('data-case="6"','6 kW')}</div><div id="ax-example" aria-live="polite"></div></div></div>
 <div class="ax-row ax-sourcehead"><h3>${T('公開技術資料','Public references')}</h3><div class="ax-smalltabs">${chipGroup(groups,'filter')}</div></div>
 <div id="ax-source-grid"></div><p class="ax-muted">${T('單板量測僅適用原廠列出的工作點與邊界。計算器預設值皆為示例，不會自動套用實測數據。','Board measurements apply at the documented operating point and boundary. Calculator defaults are illustrative and do not automatically import measured values.')}</p>`;
 setCase(6);filter();
}
function setCase(load){
 const [power,incl]=load===6?[97.08,96.97]:[98.21,97.96];
 key('example').innerHTML=`<div class="ax-auxstats">${metric(T('功率級','Power stage'),num(power),'%')+metric(T('含輔源','With aux.'),num(incl),'%')+metric(T('推算差值','Est. difference'),num(load*1e5*(1/incl-1/power),1),'W','ax-gold')}</div><small>${T('差值以輸出功率 × (1/η含輔源 − 1/η功率級) 估算。','Difference estimated as Pout × (1/ηincl − 1/ηstage).')}</small>`;
 press('case',load);
}
function filter(){
 key('source-grid').innerHTML=refs.filter(x=>state.filter==='all'||state.filter===x.group||(state.filter==='rack'&&window.PERackRefs.includes(x))).map(x=>`<article class="ax-panel ax-pad"><div class="ax-row"><b>${x.vendor}</b><small>${x.label}</small></div><h4>${x.title}</h4><p>${x[en?'en':'zh']}</p><a target="_blank" rel="noopener noreferrer" href="${x.url}">${T('查看原文','Open reference')} ↗</a></article>`).join('');
 press('filter',state.filter);
}
function press(attr,val){for(const e of all('[data-'+attr+']'))e.setAttribute('aria-pressed',String(e.dataset[attr]===String(val)))}
function setLabels(){
 const labels={hvPct:'HVDC → '+V(state.railV),ibcPct:state.railV+' → 12 V',directPct:V(state.railV)+' → Core'};
 for(const [k,v] of Object.entries(labels)){
  $('[for="ax-'+k+'"]').textContent=v;$('[data-slide="'+k+'"]').setAttribute('aria-label',v);
 }
}
function getValues(){
 const p={path:state.path,railV:state.railV};
 for(const e of all('[data-field]')){
  if(e.closest('[hidden]')&&!tools.needed(e.dataset.field))continue;
  const k=e.dataset.field;
  if(!e.checkValidity())throw Error(tools.errorHint(k)+T('請檢查「','Check “')+$('[for="'+e.id+'"]').textContent+T('」，範圍為 ','”, range ')+e.min+'–'+e.max+' '+(units[k]??'%')+(tools.whole.includes(k)?T('，請輸入整數',' • integer required'):''));
  p[k]=e.valueAsNumber;
 }
 return p;
}
function refresh(){
 window.PE5BusUpdate?.();
 const flow=state.tab==='flow',cmp=state.tab==='compare',plan=tools.isLab(),focus=state.tab==='focus',lib=state.tab==='cases'||focus;
 for(const [k,v] of [['tab',state.tab],['path',state.path],['spares',state.spares]])press(k,v);
 $('.ax-layout').hidden=lib;key('cases').hidden=state.tab!=='cases';key('topics').hidden=!focus;$('.ax-actions').hidden=lib;
 host.dataset.tool=state.tab;
 tools.deactivate();
 if(focus){showTopic(nextTopic);nextTopic=undefined}
 if(lib)return;
 tools.select();
 key('work').hidden=!plan; key('kpi').hidden=plan;
 for(const id of ['compare','flow'])key(id).hidden=id!==state.tab;
 $('.ax-board').hidden=cmp;$('.ax-scene').hidden=!flow;
 key('rail-detail').hidden=state.railV!==50||(!cmp&&state.path==='bypass');
 key('rails').hidden=!cmp&&state.path==='bypass';
 const used={high:['hv','ibc','vr'],dc:['hv','ibc','vr'],direct:['hv','direct'],bypass:['bypass','vr']}[state.path];
 for(const id of ['hv','ibc','vr','direct','bypass'])$('[data-row="'+id+'Pct"]').hidden=!(cmp||used.includes(id));
 setLabels();
 const csv=$('[data-action="csv"]');
 for(const sel of ['#ax-loss','#ax-capacity','#ax-hold','#ax-kpi','#ax-nodes','#ax-focus','#ax-compare','.ax-target'])for(const el of all(sel))el.removeAttribute('data-stale');
 key('status').hidden=true;csv.disabled=false;
 try{
  const p=getValues(),a=M.solve(p);
  if(plan)tools.render(a,p);else if(cmp)compare(p);else{
   if(flow)drawNodes(a);
   panel(a);
  }
 }catch(error){
  if(plan)key('work').replaceChildren();key('status').hidden=false;key('status').textContent=en&&window.PELAB_I18N?window.PELAB_I18N.t(error.message):error.message;
  for(const sel of ['#ax-loss','#ax-capacity','#ax-hold','#ax-kpi','#ax-nodes','#ax-focus','#ax-compare','.ax-target'])for(const el of all(sel))el.setAttribute('data-stale','');
  csv.disabled=true;
 }
}
function exportCSV(){
 const p=getValues(),compareMode=state.tab==='compare';
 const pack=compareMode?pathsWith(p):[M.solve(p)];
 const rows=[['PE.LAB V4.5','Illustrative DC model','HVDC receiving bus fixed','Only HVDC loop resistance included','Aggregate core load'],['case','source_V','bus_V','loop_mOhm','line_A','drop_V','source_kW','wire_loss_W','conversion_loss_W','total_loss_W','core_kW','core_V','efficiency_pct']];
 for(const a of pack)rows.push([a.path,a.sourceV,a.busV,p.loopMOhm,a.lineA,a.dropV,a.sourceKW,a.wireW,a.conversionW,a.lossW,a.loadKW,a.coreV,a.efficiencyPct]);
 rows.push([],['case','stage','vin_V','vout_V','input_A','output_A','eta_pct','input_kW','output_kW','loss_W']);
 for(const a of pack)for(const s of a.stages)rows.push([a.path,s.id,s.vin,s.vout,s.inA,s.outA,s.etaPct,s.pinKW,s.poutKW,s.lossW]);
 if(tools.isLab())rows.push(...tools.csv());
 const text=rows.map(row=>row.map(v=>'"'+String(typeof v==='number'?+v.toPrecision(12):v).replaceAll('"','""')+'"').join(',')).join('\r\n');
 const url=URL.createObjectURL(new Blob(['\uFEFF'+text],{type:'text/csv;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download='PELAB-AIDC-'+state.tab+'.csv';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
}
function mobileEdit(active){
 host.dataset.edit=String(active);
 const b=$('.ax-head [data-mob]');
 b.textContent=active?T('查看結果','Results'):T('調整參數','Inputs');
 b.setAttribute('aria-expanded',String(active));
 document.getElementById('pe-workspace').scrollTop=0;
}
function switchTab(t){
 if(!Object.hasOwn(tabs,t))return;
 key('msg').hidden=true;
 mobileEdit(false);state.tab=t;refresh();
}
function reset(){
 tools.reset();key('msg').hidden=true;state.path='high';state.focus='vr';state.railV=M.defaults.railV;state.spares=1;
 key('rail').value=String(state.railV);
 for(const el of all('[data-field]')){el.value=input[el.dataset.field];syncSlider(el.dataset.field)}
 refresh();
}
host.addEventListener('input',e=>{
 const el=e.target,k=el.dataset.slide||el.dataset.field;
 if(el.id==='ax-rail'){state.railV=+el.value;refresh();return}
 if(!k)return;
 if(el.dataset.slide)key(k).value=el.value;
 syncSlider(k);refresh();
});
host.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||b.disabled)return;
 if(b.closest('#rk-scope'))return;
 const d=b.dataset;
 if(b.hasAttribute('data-mob'))return mobileEdit(host.dataset.edit!=='true');
 if(b.hasAttribute('data-droop')){nextTopic='droop';return switchTab('focus')}
 if(d.tab)return switchTab(d.tab);
 if(d.open)return switchTab(d.open);
 if(d.action==='reset')return reset();
 if(d.action==='csv')return exportCSV();
 if(d.action==='save')return tools.save();
 if(d.action==='load')return key('file').click();
 if(d.rk)return tools.action(d.rk);
 if(d.case){return setCase(+d.case)}
 if(d.filter){state.filter=d.filter;filter();return}

 if(d.node)state.focus=d.node;
 if(d.spares){state.spares=+d.spares;key('failed').value=d.spares}
 if(d.path||d.choose){state.path=d.path||d.choose;state.focus=state.path==='direct'?'direct':'vr';if(d.choose)return switchTab('flow')}
 refresh();
});
let toTopics=false;
document.addEventListener('click',e=>{if(e.target.closest('[data-open-topics]')&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey)toTopics=true});
document.addEventListener('pelab:route',e=>{
 if(e.detail.route==='aidc'){switchTab(toTopics?'focus':resumeTab||'overview')}else tools.deactivate();toTopics=false;resumeTab=null;
});
// Only the existing, bounded fields can be restored by a shared calculation.
let resumeTab=null;
window.PE5RackState=()=>({tab:state.tab,path:state.path,railV:state.railV,spares:state.spares,
 ...Object.fromEntries(all('[data-field]').map(el=>[el.dataset.field,el.valueAsNumber]))});
window.PE5RackApply=patch=>{
 const s={...window.PE5RackState(),...patch};
 if(!Object.hasOwn(paths,s.path)||!Object.hasOwn(tabs,s.tab)||!M.railOptions.includes(s.railV)||![0,1,2].includes(s.spares))return false;
 for(const [k,[,lo,hi]] of Object.entries(definitions)){
  if(!Number.isFinite(s[k])||s[k]<lo||s[k]>hi||(tools.whole.includes(k)&&!Number.isInteger(s[k])))return false;
 }
 if(s.limitC<=s.inletC||s.startV<=s.endV)return false;
 for(const k of Object.keys(definitions)){key(k).value=s[k];syncSlider(k)}
 key('rail').value=s.railV;
 Object.assign(state,{path:s.path,railV:s.railV,spares:s.spares,focus:s.path==='direct'?'direct':'vr'});
 if(host.hidden)resumeTab=s.tab;
 switchTab(s.tab);
 return true;
};
cases();reset();
})();
