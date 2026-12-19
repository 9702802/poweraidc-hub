/* PE.LAB 4.5, isolated design exercises for AIDC. */
window.PETrends=function(root,en,readRack){
 'use strict';
 const F=window.PEFocus,refs=window.PEFocusRefs,T=(zh,eg)=>en?eg:zh;
 const titles={
  droop:T('50 V 母線下垂','50 V droop'),
  route:T('800 V 降壓路徑','800 V conversion'),
  shelf:T('100 kW 電源架','100 kW shelf'),
  buffer:T('GPU 削峰與回充','GPU buffering'),
  vpd:T('垂直供電 VPD','Vertical delivery'),
  pdb:T('高壓配電與熱插拔','HV distribution'),
  plant:T('溫水液冷與 CDU','Warm-water CDU')
 };
 const sub={
  droop:T('空載到滿載，母線電壓會降多少？','How much voltage is lost at full current?'),
  route:T('同一接收端功率下，比較六種低壓母線。','Compare six rails at the same receiving power.'),
  shelf:T('把接頭輸入上限和故障後輸出分開算。','Check input limits before and after a failure.'),
  buffer:T('下一次負載脈衝來臨前，儲能補得回來嗎？','Can the buffer recover before the next pulse?'),
  vpd:T('兩種供電路徑的直流壓降與相電流。','Compare DC drop and per-phase current.'),
  pdb:T('上游、熱插拔模組、IBC 和整板，哪一段先到上限？','Which stage limits board output?'),
  plant:T('少一台 CDU，還能帶走幾櫃的熱量？','Can the remaining CDUs carry the rack heat?')
 };
 const descriptions={
  droop:T('線性下垂，負載率以額定電流為基準。超過 100% 為外推，未模擬限流。此頁獨立於機櫃的固定母線。','Linear droop vs rated current. Beyond 100% is an extrapolation without current limiting. Independent of the fixed rack rail.'),
  route:T('假設送端補償 I × R，固定接收電壓。下表只含前級與低壓往返線損，未含高壓配線和核心 VRM。實際須另查調壓範圍。','Source compensates I × R to hold receiving voltage. Includes the converter and LV loop only. Verify regulation range and account for HV wiring and downstream VRMs separately.'),
  shelf:T('可供功率取在役模組合計與輸入上限 × 效率的較小值。單顆功率請填降額後可用值，未模擬整架故障。','Capacity is the lesser of surviving module output and input limit × efficiency. Use derated module ratings. No common-mode failure.'),
  buffer:T('矩形脈衝由電源優先供應，低載時以剩餘功率回充。假設初始滿儲，未考慮倍率、ESR、老化和充放電限流。','Rectangular pulses, source-first delivery and recharge at available headroom. Starts full. No C-rate, ESR, aging or current limits.'),
  vpd:T('A、B 是從穩壓器到負載的總等效電阻，按 I²R 比較。相數只用於均流檢查，不含開關損耗、寄生電感或熱降額。','A and B represent total DC path resistances. I²R covers conduction only. Equal phase sharing, no switching, inductance or thermal derating.'),
  pdb:T('上游和熱插拔取輸入端上限，乘 IBC 效率後與模組及整板輸出比較。只估算功率，未驗證啟動、SOA、絕緣或故障隔離。','Upstream and hot-swap limits precede the IBC. Compare all limits at its output. No startup, SOA, insulation or fault-isolation assessment.'),
  plant:T('每櫃液冷熱量與流量可由液冷分頁帶入。假設在役 CDU 均分流量，僅核對熱容量，不驗證泵曲線、壓降或接面溫度。','Import heat and flow from Cooling or enter them here. Equal flow sharing. Thermal capacity only, without pump curves, pressure drop or junction temperatures.')
 };
 const definitions={
  noLoadV:['空載電壓','No-load voltage','V'],fullLoadV:['滿載電壓','Full-load voltage','V'],ratedA:['額定電流','Rated current','A'],loadPct:['電流負載率','Current load','%'],
  demandKW:['負載需求','Demand','kW'],loopMOhm:['低壓迴路電阻','LV loop resistance','mΩ'],etaPct:['轉換效率','Conversion η','%'],
  unitKW:['單顆可用輸出','Output per unit','kW'],inputLimitKW:['輸入上限','Input limit','kW'],count:['裝機數量','Installed',''],failed:['故障數量','Failed',''],
  baseKW:['基載','Base power','kW'],peakKW:['尖峰負載','Peak power','kW'],pulseMs:['脈衝寬度','Pulse width','ms'],periodMs:['脈衝週期','Period','ms'],sourceKW:['電源上限','Source limit','kW'],chargePct:['充電效率','Charge η','%'],dischargePct:['放電效率','Discharge η','%'],usableWh:['可用儲能','Usable energy','Wh'],
  aUOhm:['路徑 A 電阻','Path A resistance','µΩ'],bUOhm:['路徑 B 電阻','Path B resistance','µΩ'],currentA:['總電流','Total current','A'],coreV:['核心電壓','Core voltage','V'],phases:['相數','Phases',''],phaseRatedA:['單相額定','Per phase rating','A'],
  upstreamKW:['上游輸入上限','Upstream cap','kW'],boardKW:['整板輸出上限','Board cap','kW'],hotSwapKW:['熱插拔輸入上限','Hot-swap cap','kW'],
  liquidKW:['單櫃液冷熱量','Liquid heat / rack','kW'],racks:['機櫃數量','Rack count',''],cduKW:['單台 CDU 熱容量','Heat per CDU','kW'],flowLpm:['每櫃流量','Flow per rack','L/min']
 };
 const rails=[6,12,48,50,51,54], presets={};
 for(const k of Object.keys(titles))presets[k]={...F.defaults[k]};
 // Illustrative power and current values. Only the voltage pair follows the OCP example.
 Object.assign(presets.droop,{fullLoadV:49,loadPct:100});
 Object.assign(presets.shelf,{inputLimitKW:100,unitKW:18,demandKW:95});
 Object.assign(presets.pdb,{upstreamKW:24,boardKW:12,hotSwapKW:32,count:2,unitKW:6,demandKW:10});
 presets.route={demandKW:10,loopMOhm:.1};
 for(const v of rails){definitions['e'+v]=[v+' V 前級效率',v+' V stage η','%'];presets.route['e'+v]=97}
 const saved={},buttons=Object.keys(titles);let topic='droop',csv=[];
 const $=s=>root.querySelector(s);
 const fmt=(n,d=2)=>n==null?'—':n===0?'0':Math.abs(n)<.001||Math.abs(n)>1e8?n.toExponential(2):n.toLocaleString('en-US',{maximumFractionDigits:d,minimumFractionDigits:d});
 const metric=(label,n,u,d)=>`<div><small>${label}</small><b>${fmt(n,d)} <em>${u}</em></b></div>`;
 const stats=(...entries)=>'<div class="fo-stats">'+entries.map(x=>metric(...x)).join('')+'</div>';
 const note=(ok,text)=>`<p class="fo-note ${ok?'':'fo-warn'}">${text}</p>`;
 const source=r=>`<a href="${r.url}" target="_blank" rel="noreferrer noopener">${r.vendor} · ${r.title} ↗</a> <small>${r.date}</small>`;
 function bars(items,unit){
  const max=Math.max(1e-15,...items.map(i=>i[1]));
  return `<div class="fo-bars">${items.map(([label,value],i)=>`<div><span>${label}</span><i><b style="width:${100*value/max}%;background:${['#5cdbe7','#ffcf5b','#899ffe','#77dbb8'][i%4]}"></b></i><strong>${fmt(value)} ${unit}</strong></div>`).join('')}</div>`;
 }
 const more=(a,b)=>`<div class="fo-extra"><span>${a}</span><span>${b}</span></div>`;
 function field(k,val){
  const [z,e,u]=definitions[k],count=['count','failed','racks','phases'].includes(k);
  const max=k==='loadPct'?150:u==='%'?100:count?1e5:1e6;
  const min=(['ratedA','fullLoadV','noLoadV','unitKW','periodMs','phaseRatedA','coreV','cduKW'].includes(k)||u==='%'&&k!=='loadPct') ? 0.000001 : ['racks','phases'].includes(k)?1:0;
  return `<div class="ax-field"><label for="fo-${k}">${T(z,e)}</label><div class="ax-input"><input required id="fo-${k}" data-fo="${k}" type="number" inputmode="${count?'numeric':'decimal'}" value="${val}" min="${min}" max="${max}" step="${count?1:'any'}"><span>${u}</span></div></div>`;
 }
 const importNames={shelf:T('帶入母線負載','Use bus demand'),route:T('帶入母線負載','Use bus demand'),plant:T('帶入液冷數據','Use cooling data')};
 function render(k){
  if(!Object.hasOwn(titles,k))return;
  topic=k;
  const p=saved[k]||presets[k],ref=refs[k];
  root.innerHTML=`<div class="fo-index ax-panel"><h3>${T('AIDC 熱門專題','AIDC field notes')}</h3>
  <p class="ax-muted">${T('依 2026 年公開技術資料選題','Selected from 2026 publications')}</p>
  <nav>${buttons.map((g,i)=>`<button type="button" data-which="${g}" aria-pressed="${k===g}"><small>0${i+1}</small>${titles[g]}</button>`).join('')}</nav></div>
  <div class="fo-lab ax-panel ax-pad"><div class="fo-header"><div><h3>${titles[k]}</h3><p>${sub[k]}</p></div>
  <div>${importNames[k]?`<button type="button" class="rk-btn" data-do="read">${importNames[k]}</button>`:''}
  <button type="button" class="rk-btn" data-do="reset">↺ ${T('重設','Reset')}</button>
  <button type="button" class="rk-btn" data-do="csv">↓ CSV</button></div></div>
  <div class="fo-fields">${Object.keys(p).map(key=>field(key,p[key])).join('')}</div>
  ${k==='droop'?`<input id="fo-slider" type="range" min="0" max="150" step="any" value="${p.loadPct}" aria-label="${T('負載率掃描','Sweep load')}">`:''}
  <div id="fo-msg" role="status" hidden></div><div id="fo-out" aria-live="polite"></div>
  <p class="ax-muted fo-limit">${T('示例假設','Example assumptions')} · ${descriptions[k]}</p>
  <div class="fo-source"><b>${T('公開案例','Source note')}</b>　${ref[en?'en':'zh']}<div>${source(ref)}${ref.more?'<br>'+source(ref.more):''}</div></div>
  </div>`;
  calculate();
 }
 function droop(p,x){
  const end=Math.min(150,p.noLoadV===p.fullLoadV?150:100*p.noLoadV/(p.noLoadV-p.fullLoadV)),w=430,start=56;
  const pos=v=>start+w*v/end;
  const voltage=v=>p.noLoadV-(p.noLoadV-p.fullLoadV)*v/100;
  const range=Math.max(.05,p.noLoadV-voltage(end)),y=v=>24+90*(p.noLoadV-v)/range;
  const px=pos(p.loadPct),py=y(x.outputV);
  const ticks=[0,50,100,...(end>=149.999?[150]:[])];
  const line=`<svg class="fo-wave" viewBox="0 0 510 150" role="img" aria-label="${T('輸出電壓與負載率','Output voltage vs load')}">
    <rect x="${pos(100)}" y="14" width="${pos(end)-pos(100)}" height="108" fill="#fac9680b"/>
    ${ticks.map(t=>`<path d="M${pos(t)} 14 V124" stroke="#2a4054"/><text x="${pos(t)}" y="142" text-anchor="middle">${t}%</text>`).join('')}
    ${[p.noLoadV,(p.noLoadV+voltage(end))/2,voltage(end)].filter((v,i)=>!i||p.noLoadV!==p.fullLoadV).map(v=>`<path d="M56 ${y(v)} H486" stroke="#24384a"/><text x="48" y="${y(v)+4}" text-anchor="end">${fmt(v,2)}</text>`).join('')}
    <path d="M56 24 L${pos(100)} ${y(p.fullLoadV)}" stroke="#62dbe6" stroke-width="2.6" fill="none"/>
    <path d="M${pos(100)} ${y(p.fullLoadV)} L486 ${y(voltage(end))}" stroke="#ffcf60" stroke-width="2.6" stroke-dasharray="5 3"/>
    <path d="M${px} 14V123" stroke="#f5d977" stroke-dasharray="3 4"/><circle cx="${px}" cy="${py}" r="5" fill="#ffcf60" stroke="#091823" stroke-width="2"/></svg>`;
  return stats([T('輸出電壓','Output'),x.outputV,'V',3],[T('負載電流','Current'),x.currentA,'A'],[T('等效下垂電阻','Droop slope'),x.slopeMOhm,'mΩ',3])+line+
    more('Vout = V₀ − I × R',T('輸出功率 ','Output ')+fmt(x.powerKW,3)+' kW')+(x.overload?note(false,T('超過額定電流，虛線區只作數學外推。','Above rated current. Dashed line is an extrapolation.')):'');
 }
 function routes(p){
  const rows=rails.map(railV=>({railV,...F.route({railV,loopMOhm:p.loopMOhm,demandKW:p.demandKW,etaPct:p['e'+railV]})}));
  csv.push([],Object.keys(rows[0]),...rows.map(r=>Object.values(r)));
  const a=rows[2],b=rows[3];
  return stats([T('50 V 電流','50 V current'),b.currentA,'A'],[T('50 V 線損','50 V wiring'),b.lineW,'W',3],[T('較 48 V 節省','Wire saving vs 48 V'),a.lineW-b.lineW,'W',3])+
   `<div class="fo-table"><table><thead><tr>${[T('接收 V','Bus V'),T('電流 A','I (A)'),T('送端 V','Send V'),T('線損 W','Wire W'),T('輸入 kW','In kW'),T('總效率 %','Net η %')].map(h=>'<th>'+h+'</th>').join('')}</tr></thead><tbody>${rows.map(r=>`<tr class="${r.railV===50?'fo-highlight':''}">${[r.railV,fmt(r.currentA),fmt(r.sendV,3),fmt(r.lineW,3),fmt(r.inputKW,4),fmt(r.efficiencyPct)].map(n=>'<td>'+n+'</td>').join('')}</tr>`).join('')}</tbody></table></div>`;
 }

 function output(k,p,x){
  const names={upstream:T('上游','Upstream'),hotSwap:T('熱插拔','Hot-swap'),module:T('模組','Modules'),board:T('整板','Board'),input:T('輸入','Input'),both:T('模組與輸入','Both')};
  if(k==='droop')return droop(p,x);
  if(k==='route')return routes(p);
  if(k==='shelf')return stats([T('可供輸出','Available'),x.availableKW,'kW'],[T('故障後輸出','After failure'),x.afterKW,'kW'],[T('故障後餘量','Remaining margin'),x.afterMarginKW,'kW'])+
   bars([[T('全數模組','All modules'),x.ratedKW],[T('輸入折算','Input × η'),x.inputCapKW],[T('剩餘模組','Survivors'),x.afterRatedKW],[T('負載需求','Demand'),p.demandKW]],'kW')+
   note(x.afterCanSupply,T('限制來源 ','Limiting factor ')+names[x.limiter]+' → '+names[x.afterLimiter]+' · '+(x.afterCanSupply?T('故障後可供應負載','Demand covered after failure'):T('故障後供電不足','Insufficient after failure')));
  if(k==='buffer')return stats([T('需削減峰值','Peak deficit'),x.deficitKW,'kW'],[T('每次抽取','Energy / pulse'),x.drawWh,'Wh',3],[T('所需回充時間','Recharge time'),x.rechargeMs,x.rechargeMs===null?'':'ms'])+
   bars([[T('單次抽取','Draw'),x.drawWh],[T('可用儲能','Capacity'),p.usableWh],[T('低載可補上限','Recharge potential'),x.recoverableWh]],'Wh')+
   more(T('平均負載 ','Average ')+fmt(x.averageKW)+' kW',T('可回充時窗 ','Recharge window ')+fmt(x.offMs)+' ms')+
   note(x.sustainable,(x.canCover?T('儲能足夠','Capacity OK'):T('單次儲能不足','Too little energy'))+' · '+(x.canRecharge?T('可於週期內補足','Recharge fits in period'):T('每週期短缺 ','Short per cycle ')+fmt(x.shortfallWh,3)+' Wh'));
  if(k==='vpd')return stats([T('A 壓降','A drop'),x.aDropMV,'mV'],[T('B 壓降','B drop'),x.bDropMV,'mV'],[T('改用 B 節省','A − B loss'),x.savedW,'W'])+
   bars([[T('A 銅損','A loss'),x.aLossW],[T('B 銅損','B loss'),x.bLossW]],'W')+
   more('ΔV / Vcore　'+fmt(x.aDropPct)+'% → '+fmt(x.bDropPct)+'%',T('核心功率 ','Core power ')+fmt(x.coreW)+' W')+
   note(x.withinRating&&Math.max(x.aDropPct,x.bDropPct)<100,T('相電流 ','Current per phase ')+fmt(x.phaseA)+' A · '+fmt(x.phasePct)+'% · '+T('至少 ','Minimum ')+x.minPhases+T(' 相',' phases')+(Math.max(x.aDropPct,x.bDropPct)>=100?T(' · 壓降已達核心電壓，請檢查條件。',' · Drop reaches core voltage. Check inputs.'):''));
  if(k==='pdb')return stats([T('整體可供','Available'),x.availableKW,'kW'],[T('負載餘量','Margin'),x.marginKW,'kW'],[T('IBC 損耗','IBC loss'),x.lossW,'W'])+
   bars([[names.upstream+' × η',x.upstreamOutKW],[names.hotSwap+' × η',x.hotSwapOutKW],[names.module,x.moduleOutKW],[names.board,p.boardKW]],'kW')+
   note(x.canSupply,T('限制來源 ','Limiting factors ')+x.limits.map(t=>names[t]).join(' + ')+' · '+(x.canSupply?T('可供應負載','Demand covered'):T('需求超過可供功率','Demand exceeds capacity')))+
   more(T('實際供應 ','Served ')+fmt(Math.min(p.demandKW,x.availableKW))+' kW',T('所需輸入 ','Input ')+fmt(x.inputKW)+' kW');
  if(k==='plant')return stats([T('總液冷需求','Total heat'),x.demandKW,'kW'],[T('總流量','Flow'),x.totalLpm,'L/min'],[T('故障後餘量','Margin after fault'),x.afterMarginKW,'kW'])+
   bars([[T('全部 CDU','All CDUs'),x.availableKW],[T('故障後','After fault'),x.afterKW],[T('機櫃需求','Rack demand'),x.demandKW]],'kW')+
   more(T('每台所需流量 ','Per CDU ')+fmt(x.perCDULpm)+' → '+fmt(x.afterPerCDULpm)+' L/min',T('至少 ','Required ')+x.required+T(' 台在役',' online'))+
   note(x.afterCanSupply,(x.afterCanSupply?T('熱容量足夠','Thermal capacity OK'):T('熱容量不足','Thermal shortfall'))+' · '+T('故障後可支援 ','After fault ')+(p.liquidKW>0?Math.floor(x.afterKW/p.liquidKW+1e-10)+T(' 櫃',' racks'):'—'));
 }
 function calculate(){
  const box=$('#fo-out'),msg=$('#fo-msg'),download=$('[data-do="csv"]');
  msg.hidden=true;csv=[];download.disabled=true;
  try{
   const p={};
   for(const el of root.querySelectorAll('[data-fo]')){
    const k=el.dataset.fo;
    if(!el.checkValidity())throw Error(T(definitions[k][0],definitions[k][1])+T(' 請輸入 ',' expects ')+el.min+'–'+el.max+(el.step==='1'?T(' 的整數',' (integer)'):''));
    p[k]=el.valueAsNumber;
   }
   const x=topic==='route'?{}:F[topic](p);
   saved[topic]=p;
   csv=[['PE.LAB 4.5',topic,'Illustrative model'],['type','key','value'],...Object.entries(p).map(([k,v])=>['input',k,v]),...Object.entries(x).map(([k,v])=>['result',k,Array.isArray(v)?v.join('+'):v])];
   box.innerHTML=output(topic,p,x);download.disabled=false;
   if(topic==='droop')$('#fo-slider').value=p.loadPct;
  }catch(e){
   box.innerHTML='';msg.hidden=false;
   const parts=e.message.split(' / ');msg.textContent=parts[en?parts.length-1:0];
  }
 }
 function download(){
  const data=csv.map(r=>r.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\r\n');
  const a=document.createElement('a'),url=URL.createObjectURL(new Blob(['\ufeff'+data],{type:'text/csv;charset=utf-8'}));
  a.href=url;a.download='PELAB-focus-'+topic+'.csv';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
 }
 root.addEventListener('input',e=>{
  e.stopPropagation();
  if(e.target.id==='fo-slider')$('#fo-loadPct').value=String(Math.round(e.target.valueAsNumber*10)/10);
  calculate();
 });
 root.addEventListener('click',e=>{
  e.stopPropagation();
  const b=e.target.closest('button');if(!b||b.disabled)return;
  if(b.dataset.which){render(b.dataset.which);document.getElementById('pe-workspace').scrollTop=0;return}
  if(b.dataset.do==='reset'){delete saved[topic];render(topic);return}
  if(b.dataset.do==='csv'){download();return}
  if(b.dataset.do==='read'){
   const msg=$('#fo-msg');let snapshot;
   try{snapshot=readRack(topic)}catch(e){msg.hidden=false;msg.textContent=en&&window.PELAB_I18N?window.PELAB_I18N.t(e.message):e.message;return}
   for(const [k,v] of Object.entries(snapshot))$('#fo-'+k).value=String(+v.toPrecision(7));
   calculate();
   if(msg.hidden){msg.hidden=false;msg.textContent=T('已帶入目前機櫃的試算值。後續調整互不影響。','Rack snapshot imported. Further changes stay local.')}
  }
 });
 return k=>render(k||topic)
};
