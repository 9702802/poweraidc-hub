(function(){
'use strict';
const M=window.PELabIntegrated;
const $=id=>document.getElementById(id);
const nf=x=>Number.isFinite(x)?Number(x.toPrecision(6)).toLocaleString('en-US',{maximumSignificantDigits:6}):'超出數值範圍';
const opt=(options,selected,kind)=>options.map(v=>'<option value="'+v+'"'+(v===selected?' selected':'')+'>'+({uH:'µH',uF:'µF',um:'µm',mOhm:'mΩ',Ohm:'Ω',C:'°C',fraction:'小數',external:'外層',internal:'內層'}[v]||(kind==='t'&&v==='F'?'°F':v))+'</option>').join('');
const U={volt:['V','mV'],freq:['Hz','kHz','MHz'],l:['nH','uH','mH','H'],c:['nF','uF','mF','F'],r:['mOhm','Ohm'],i:['A','mA'],p:['mW','W','kW','MW'],eta:['%','fraction'],t:['C','F'],w:['mil','mm'],cu:['oz','mil','um']};
const conv={volt:['toVolts','fromVolts'],freq:['toHertz','fromHertz'],l:['toHenries','fromHenries'],c:['toFarads','fromFarads'],r:['toOhms','fromOhms'],i:['toAmps','fromAmps'],p:['toWatts','fromWatts'],eta:['toEfficiencyFraction','fromEfficiencyFraction'],t:['tempRiseToC','tempRiseFromC'],w:['widthToMil','widthFromMil'],cu:['thicknessToMil','thicknessFromMil']};
// Keep the exact model warnings alongside the render that produced these rows.
// Read units and fields again at export time, rejecting missing or stale renders.
const outputReaders = new Map();
M.outputFor = id => outputReaders.get(id)?.() ?? null;
const local = text => window.PELAB_I18N?.t(text) ?? text;
function create(id,fields,render,extra='',presets=[],links=''){
 const root=$('int-'+id);if(!root)return;
 root.innerHTML='<div class="pe-panel pe-int-form"><div class="pe-int-presets">'+presets.map(([name],i)=>'<button type="button" class="pe-secondary" data-preset="'+i+'">'+name+'</button>').join('')+'<button type="button" class="pe-secondary" data-reset>重設</button></div>'+extra+fields.map(([key,label,value,kind,unit])=>'<div class="pe-int-field" data-field="'+key+'"><label for="i-'+id+'-'+key+'">'+label+'</label><div><input id="i-'+id+'-'+key+'" data-value="'+key+'" type="number" step="any" value="'+value+'" aria-label="'+label+'">'+(kind?'<select data-unit="'+key+'" aria-label="'+label+' 單位">'+opt(U[kind],unit,kind)+'</select>':'')+'</div></div>').join('')+'</div><div class="pe-panel"><div class="pe-int-result" aria-live="polite"></div>'+links+'</div>';
 const q=s=>root.querySelector(s),qa=s=>[...root.querySelectorAll(s)];
 const field=k=>q('[data-value="'+k+'"]'),unit=k=>q('[data-unit="'+k+'"]');
 const raw=k=>{const v=String(field(k).value);return v.trim()===''?NaN:Number(v)};
 const get=k=>{const f=fields.find(x=>x[0]===k);return f[3]?M[conv[f[3]][0]](raw(k),unit(k).value):raw(k)};
 const show=(k,on)=>q('[data-field="'+k+'"]').hidden=!on;
 const mode=k=>q('[data-mode="'+k+'"]').value;
 const result=q('.pe-int-result');
 const guarded=id==='ipc2221'||id==='buck-design';
 let output=null;
 const signature=()=>JSON.stringify(qa('[data-value],[data-unit],[data-mode]').map(e=>e.value));
 const values=()=>qa('.pe-int-metrics strong').map(e=>e.textContent.trim());
 if(guarded)outputReaders.set(id,()=>{
   if(!output||signature()!==output.signature||JSON.stringify(values())!==output.values)return null;
   return output.details;
 });
 function update(){
  output=null;
  try{
   const state=render({get,show,mode,q,result,unit});
   if(guarded){
    if(!state.values.every(Number.isFinite))throw new RangeError();
    const reasons=Object.freeze([...state.warnings]);
    const warning=local(q('.pe-int-result .pe-int-warning')?.textContent||'');
    const notes=Object.freeze(qa('.pe-int-result .pe-note').map(e=>local(e.textContent)));
    if(Boolean(reasons.length)!==Boolean(warning)||!notes.length)throw new Error();
    const inputs=qa('[data-mode]').map(e=>[local(e.parentNode.firstChild.textContent),local(e.selectedOptions[0].textContent)]);
    for(const [key,label] of fields){
     if(!field(key).closest('[data-field]').hidden)inputs.push([local(label),field(key).value+' '+unit(key).selectedOptions[0].textContent]);
    }
    const details=Object.freeze({
      route:id,version:'V5.0 · 87fd0e66',status:reasons.length?'warning':'valid',reasons,warning,notes,
      inputs:Object.freeze(inputs.map(pair=>Object.freeze(pair)))
    });
    output={signature:signature(),values:JSON.stringify(values()),details};
   }
  }catch(e){result.innerHTML='<p role="alert" class="pe-int-warning">輸入無效：請檢查數值範圍、單位與工作條件。</p>';for(const b of qa('[data-transfer]'))b.disabled=true;}}
 function set(values){for(const [k,v,kind,u,def] of fields.map(f=>[f[0],f[2],f[3],f[4],values[f[0]]])){field(k).value=Array.isArray(def)?def[0]:def??v;if(kind){unit(k).value=Array.isArray(def)?def[1]:u;unit(k).dataset.previous=unit(k).value;}}for(const e of qa('[data-mode]'))e.value=values[e.dataset.mode]??e.options[0].value;update();}
 for(const e of qa('[data-unit]'))e.addEventListener('change',()=>{const k=e.dataset.unit,f=fields.find(x=>x[0]===k),v=raw(k),old=e.dataset.previous;if(Number.isFinite(v))field(k).value=Number(M[conv[f[3]][1]](M[conv[f[3]][0]](v,old),e.value).toPrecision(12));e.dataset.previous=e.value;update()});
 for(const e of qa('[data-value], [data-mode]'))e.addEventListener('input',update);
 for(const e of qa('[data-preset]'))e.addEventListener('click',()=>set(presets[Number(e.dataset.preset)][1]));
 q('[data-reset]').addEventListener('click',()=>set({}));set({});
 return {q,get,update,set};
}
const metric=(label,num,unit='')=>'<div><small>'+label+'</small><strong>'+nf(num)+' '+unit+'</strong></div>';
const metrics=a=>'<div class="pe-int-metrics">'+a.map(x=>metric(...x)).join('')+'</div>';
const note=s=>'<p class="pe-note">'+s+'</p>';
const warn=s=>'<p class="pe-int-warning">'+s+'</p>';
const select=(id,label,options)=>'<label class="pe-int-mode">'+label+'<select data-mode="'+id+'">'+options.map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+'</select></label>';
const bar=(label,ratio,color)=>'<div class="pe-int-bar-label">'+label+'</div><div class="pe-int-bar"><span style="width:'+(Number.isFinite(ratio)?Math.max(0,Math.min(100,ratio*100)):0)+'%;background:'+color+'"></span></div>';
const buck=create('buck-design',[['vin','輸入電壓 Vin',12,'volt','V'],['vout','目標 Vout',5,'volt','V'],['fs','切換頻率',500,'freq','kHz'],['l','電感 L',10,'l','uH'],['c','輸出電容 C',44,'c','uF'],['esr','電容 ESR',10,'r','mOhm'],['i','輸出電流',2,'i','A']],({get,result,q})=>{
 const input={vin:get('vin'),vout:get('vout'),fsw:get('fs'),inductance:get('l'),capacitance:get('c'),esr:get('esr'),iout:get('i')},r=M.buckSteadyState(input);
 result.innerHTML='<h3>'+r.mode+' · 穩態結果</h3>'+metrics([['Duty',r.duty*100,'%'],['ΔIL',r.deltaIL,'A'],['IL peak',r.ilPeak,'A'],['IL valley',r.ilValley,'A'],['電容漣波',r.deltaVoutCap*1000,'mV'],['ESR 漣波',r.deltaVoutEsr*1000,'mV'],['輸出漣波（保守疊加）',r.deltaVout*1000,'mV'],['臨界電流',r.deltaIL/2,'A']])+bar('電容漣波占比',r.deltaVoutCap/r.deltaVout,'var(--cyan)')+bar('ESR 漣波占比',r.deltaVoutEsr/r.deltaVout,'var(--gold)')+(r.mode==='DCM'?warn('DCM：以上為 CCM 公式外推，負谷值及漣波不可當作真實 DCM 結果。'):note('固定頻率、理想 CCM；ΔV = ΔIL/(8fsC) + ΔIL·ESR。'))+note('保留既有公式。未含寄生、控制或實際電容隨偏壓變化。');
 q('[data-transfer]').disabled=r.mode!=='CCM'||input.iout<=0||![input.vin,r.duty*100,input.fsw/1000,input.inductance*1e6,input.vout/input.iout].every(v=>Number.isFinite(v)&&v>=.001&&v<=1e6);
 return {warnings:r.warnings,values:[r.duty,r.deltaIL,r.ilPeak,r.ilValley,r.deltaVoutCap*1000,r.deltaVoutEsr*1000,r.deltaVout*1000]};
 },'', [['12 → 5 V',{}],['48 → 12 V',{vin:48,vout:12,fs:400,l:4.7,c:220,esr:5,i:40}],['12 → 1.8 V',{vin:12,vout:1.8,fs:[1,'MHz'],l:.47,c:100,esr:2,i:25}],['DCM 示例',{i:.2}]],'<button type="button" class="pe-secondary" data-transfer>套用 CCM 規格至波形實驗 →</button>'+note('波形使用理想電阻負載，不含 C/ESR；DCM 或超出可操作範圍時停用。'));
 if(buck)buck.q('[data-transfer]').addEventListener('click',()=>{const g=buck.get;if(window.PELabApplyBuck&&window.PELabApplyBuck({vin:g('vin'),d:g('vout')/g('vin')*100,fs:g('fs')/1000,l:g('l')*1e6,r:g('vout')/g('i')}))location.hash='#/pe-lab';});
create('ipc2221',[['th','銅厚',1,'cu','oz'],['i','電流',5,'i','A'],['w','線寬',100,'w','mil'],['t','溫升 ΔT',10,'t','C']],({get,show,mode,result})=>{
 const m=mode('calc'),layer=mode('layer');show('i',m!=='current');show('w',m!=='width');show('t',m!=='rise');
 const input={layer,thicknessMil:get('th'),current:get('i'),widthMil:get('w'),deltaT:get('t')};
 const r=m==='current'?M.traceCurrent(input):m==='width'?M.traceWidth(input):M.traceTemperatureRise(input);
 const I=r.current??input.current,W=r.widthMil??input.widthMil,T=r.deltaT??input.deltaT;
 result.innerHTML='<h3>IPC-2221 · '+(layer==='external'?'外層':'內層')+'</h3>'+metrics([['載流量',I,'A'],['線寬',W,'mil'],['線寬',M.milToMm(W),'mm'],['溫升',T,'°C'],['溫升',M.deltaCtoF(T),'°F'],['銅截面',r.areaMil2,'mil²']])+(r.warnings.length?warn('超出舊模型有效範圍：'+(I>35?'I > 35 A；':'')+(T<10||T>100?'ΔT 不在 10–100°C；':'')+'結果為外推。'):note('位於經驗式指定範圍 I ≤ 35 A、10–100°C。'))+note('I = k·ΔT^0.44·A^0.725；k 外層 0.048、內層 0.024；A 為 mil²。非 IPC-2152、CFD 或安規驗證；疊構、銅鋪面散熱、過孔、環境及相鄰熱源須另驗證。');
 return {warnings:r.warnings,values:[I,W,M.milToMm(W),T,M.deltaCtoF(T),r.areaMil2]};
 },select('calc','計算方向',[['width','求線寬'],['current','求載流量'],['rise','求溫升']])+select('layer','層別',[['external','外層'],['internal','內層']]),[],'<a class="pe-secondary" href="#/pcb">PCB DC 電阻 / 壓降模型 →</a>');
const efficiency=create('efficiency',[['pout','輸出功率 Pout',6,'p','kW'],['pin','輸入功率 Pin',6.122449,'p','kW'],['eta','效率 η',98,'eta','%'],['target','目標效率',98.5,'eta','%']],({get,show,mode,result})=>{
 const measured=mode('calc')==='measured',pout=get('pout');show('pin',measured);show('eta',!measured);
 const eta=measured?M.efficiencyFromPowers({pin:get('pin'),pout}).efficiency:get('eta');
 const r=measured?{pin:get('pin'),ploss:M.efficiencyFromPowers({pin:get('pin'),pout}).ploss}:M.lossFromEfficiency({pout,efficiency:eta});
 const b=M.lossBudget(pout,get('target'),r.ploss),u=mode('out'),f=x=>M.fromWatts(x,u);
 result.innerHTML='<h3>功率平衡</h3>'+metrics([['Pin',f(r.pin),u],['Pout',f(pout),u],['Ploss',f(r.ploss),u],['效率',eta*100,'%']])+bar('有效輸出 / 輸入功率',r.pin?pout/r.pin:0,'var(--cyan)')+'<h3>設計損耗預算</h3>'+metrics([['目標允許損耗',f(b.allowed),u],['目前損耗',f(r.ploss),u],['裕量（正值達標）',f(b.margin),u]])+(pout===0?warn('零輸出：損耗裕量不能作為滿載設計判定。'):b.margin<-1e-8?warn('尚差 '+nf(f(-b.margin))+' '+u+' 損耗改善。'):note('此工況符合輸入的效率目標。'))+note('Pin = Pout/η；Ploss = Pin − Pout。以同一功率邊界比較，未含未輸入的風扇、輔助電源或外部散熱耗能。');
 },select('calc','計算方式',[['spec','Pout + η → Pin / Ploss'],['measured','Pin + Pout → η / Ploss']])+select('out','結果功率單位',['W','mW','kW','MW'].map(x=>[x,x])),[['6 kW / 98%',{}],['33 kW / 97.5%',{pout:33,eta:97.5}],['1.2 MW / 96.5%',{pout:[1.2,'MW'],eta:96.5,out:'kW'}]],'<button type="button" class="pe-secondary" data-import>匯入目前元件級損耗估算</button> <a class="pe-secondary" href="#/loss">查看元件級 Loss Breakdown →</a>'+note('匯入的是模型估算，非實測；請自行確認功率邊界。'));
if(efficiency)efficiency.q('[data-import]').addEventListener('click',()=>{const c=window.PELabLossCase;if(c){const target=efficiency.get('target');efficiency.set({calc:'measured',pout:[c.pout,'W'],pin:[c.pin,'W'],target:[target*100,'%']});}});
create('gate-drive',[['q','每顆 Qg (nC)',40],['v','驅動擺幅 ΔVGS (V)',10],['f','每顆切換頻率 (kHz)',100],['n','相同 MOSFET 數量',2]],({get,result})=>{
 const q=get('q'),v=get('v'),f=get('f'),n=get('n'),p=M.gateDrive(q*1e-9,v,f*1000,n);
 result.innerHTML='<h3>閘極驅動供電負擔</h3>'+metrics([['總功耗',p*1000,'mW'],['總功耗',p,'W'],['每顆功耗',p*1000/n,'mW'],['每週期總能量',q*v*n,'nJ'],['平均供電電流（理想）',q*f*n/1000,'mA']])+note('P = N·Qg·ΔVGS·fs。每顆每周期一次完整充放電；不含靜態電流、隔離電源效率、Miller clamp、負壓源能量與寄生。Qg 應於實際 VDS、ID、VGS 條件確認。');
 },'',[['2 顆 / 100 kHz',{}],['4 顆 / 500 kHz',{n:4,f:500}]],'<a class="pe-secondary" href="#/semiconductor">功率元件比較 →</a> <a class="pe-secondary" href="#/loss">元件級損耗 →</a>');
})();
