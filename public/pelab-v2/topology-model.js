(function(root){
'use strict';
const common='https://www.ti.com/document-viewer/lit/html/SLVAFJ4';
const defs=[
{id:'buck',name:'Buck',zh:'降壓',group:'noniso',mode:'existing',link:'#/pe-lab',summary:'輸出電壓低於輸入；常見於 POL 與 DC bus 降壓。',source:common},
{id:'boost',name:'Boost',zh:'升壓',group:'noniso',mode:'existing',link:'#/pe-lab',summary:'輸出高於輸入；常用於電池升壓與 PFC 前級。',source:common},
{id:'bb',name:'Inverting Buck-Boost',zh:'反相升降壓',group:'noniso',mode:'ratio',sign:-1,eq:'Vout = −Vin · D/(1−D)',summary:'單電感反相升降壓，可生成負電源。',fit:'類比負電源、偏壓、低至中功率轉換',tradeoff:'輸入及輸出電流具脈動；開關理想阻斷電壓為 Vin + |Vout|。',nodes:['DC source','Switch + L','Diode / C','Negative rail'],on:'S ON：電源對電感儲能；二極體截止，輸出電容供電。',off:'S OFF：電感經二極體向負輸出端釋能。',source:'https://www.ti.com/document-viewer/lit/html/SLVAFJ7'},
{id:'four',name:'4-Switch Buck-Boost',zh:'四開關非反相升降壓',group:'noniso',mode:'four',eq:'Buck: Vout = D·Vin / Boost: Vout = Vin/(1−D)',summary:'兩組半橋與共用電感，輸入跨越輸出電壓。',fit:'電池設備、車載電源、寬輸入電壓 DC-DC',tradeoff:'跨區切換需要控制策略；此處只顯示純 Buck 或純 Boost 區，不含混合切換。',nodes:['DC source','Input half bridge','Inductor','Output half bridge'],on:'Buck 區：輸出側高側常導通，輸入側 PWM。',off:'Boost 區：輸入側高側常導通，輸出側 PWM。',source:'https://www.ti.com/document-viewer/lit/html/SLVAFJ5'},
{id:'sepic',name:'SEPIC',zh:'非反相升降壓',group:'noniso',mode:'ratio',sign:1,eq:'Vout = Vin · D/(1−D)',summary:'雙電感與串聯能量傳遞電容，輸出不反相。',fit:'電池供電、LED、輸入跨越輸出電壓',tradeoff:'輸入電感電流連續（CCM），輸出二極體電流脈動；傳能電容 RMS 需驗證。',nodes:['Input L1','Switch / transfer C','L2 + diode','Output C'],on:'S ON：L1、L2 電流上升；傳能電容供應 L2。',off:'S OFF：L1、L2 電流經二極體輸出，傳能電容補充電荷。',source:'https://www.ti.com/document-viewer/lit/html/SLVAFJ6'},
{id:'cuk',name:'Ćuk',zh:'反相雙電感',group:'noniso',mode:'ratio',sign:-1,eq:'Vout = −Vin · D/(1−D)',summary:'使用電容傳遞能量，CCM 下輸入與輸出電感電流連續。',fit:'低電流漣波負電源、類比偏壓',tradeoff:'傳能電容的電壓與 RMS 電流較重要；需防止啟動與寄生應力。',nodes:['Input L1','Transfer capacitor','Switch / diode','Output L2'],on:'S ON：L1 儲能，傳能電容經輸出電感路徑供電。',off:'S OFF：輸入電感為傳能電容充電，輸出電感維持輸出。',source:'https://www.ti.com/document-viewer/lit/html/SLVAFJ7'},
{id:'zeta',name:'Zeta',zh:'非反相雙電感',group:'noniso',mode:'ratio',sign:1,eq:'Vout = Vin · D/(1−D)',summary:'與 SEPIC 同樣能升降壓，輸出電感電流連續。',fit:'低輸出電流紋波、LED 與寬輸入 DC-DC',tradeoff:'輸入電流脈動；高側開關驅動及傳能電容是設計重點。',nodes:['Input switch','L1 + transfer C','Diode / L2','Output C'],on:'S ON：輸入與傳能電容的作用使電感電流上升。',off:'S OFF：二極體導通，輸出電感維持負載電流。',source:'https://www.ti.com/document-viewer/lit/html/SLVAFJ6'},
{id:'flyback',name:'Flyback',zh:'返馳式',group:'iso',mode:'flyback',eq:'Vout = Vin · D/[n(1−D)]',summary:'耦合電感儲能後轉移至二次側；可隔離升降壓。',fit:'Auxiliary power、充電器、隔離偏壓',tradeoff:'漏感尖峰、箝位損耗及磁芯儲能限制；理想 Vds = Vin + n·Vout，不含尖峰。',nodes:['Primary switch','Coupled inductor','Secondary rectifier','Output C'],on:'S ON：磁化電感儲能，二次側截止。',off:'S OFF：磁化能量經二次整流傳給負載。',source:'https://www.ti.com/document-viewer/lit/html/slvafk6'},
{id:'forward',name:'Forward',zh:'順向式',group:'iso',mode:'forward',eq:'Vout = Vin · D/n',summary:'主開關導通時直接向二次側送能，輸出 LC 濾波。',fit:'隔離式 DC-DC、中低功率電源',tradeoff:'必須磁通復位；等匝數復位繞組時理想 D 不超過 0.5（需保留裕度）。',nodes:['Primary switch','Transformer + reset','Rectifier','Output LC'],on:'S ON：變壓器直接傳能，輸出電感電流上升。',off:'S OFF：輸出續流二極體導通，磁芯經復位路徑去磁。',source:'https://www.ti.com/lit/an/snva603/snva603.pdf'},
{id:'psfb',name:'PSFB',zh:'相移全橋',group:'iso',mode:'psfb',eq:'Vout = Vin · Deff/n',summary:'兩個橋臂相移，控制整流後有效脈寬。',fit:'高功率 DC-DC、電信電源、充電器',tradeoff:'漏感導致有效占空比損失；循環電流及 ZVS 範圍需要實際驗證。',nodes:['Full bridge','HF transformer','Full-wave rectifier','Output LC'],on:'有效傳能區：橋臂差動電壓為 ±Vin，二次整流輸出。',off:'續流區：橋臂差動電壓為零，輸出電感續流。',source:'https://www.ti.com/lit/an/slua560d/slua560d.pdf'},
{id:'llc',name:'LLC',zh:'諧振式',group:'iso',mode:'existing',link:'#/llc',summary:'頻率控制諧振槽與變壓器，適合高效率隔離轉換。',source:'https://www.ti.com/tool/UCD3138FW_LLC'},
{id:'dab',name:'Dual Active Bridge',zh:'雙主動橋',group:'bi',mode:'dab',eq:'P = Vin·n·Vout·φ(π−|φ|)/(2π²fsL)',summary:'兩組主動全橋透過漏感與相位差傳能，可雙向。',fit:'儲能、EV 充放電、隔離式 DC distribution',tradeoff:'電壓不匹配可能引起循環電流；SPS 模型未估算 RMS、ZVS 或損耗。',nodes:['DC bus A','Active bridge A','L + transformer','Active bridge B'],on:'φ > 0：A 橋超前 B 橋，正向功率。',off:'φ < 0：B 橋超前 A 橋，反向功率。',source:'https://www.ti.com/tool/TIDA-010054'},
{id:'pfc',name:'Boost / Totem-pole PFC',zh:'升壓型功率因數校正',group:'ac',mode:'pfc',eq:'D(θ) = 1 − √2·Vac·|sin θ|/Vbus',summary:'升壓型 PFC 使輸入電流近似正弦，提高功率因數。',fit:'AC-DC PSU、伺服器與充電器前級',tradeoff:'Totem-pole 跨零換向及 EMI 需專門控制；瞬時理想 Duty 不含零交越死區。',nodes:['AC input','EMI + boost L','Rectifier / switch leg','HV DC bus'],on:'高頻儲能區：電感電流上升。',off:'高頻釋能區：電感向 DC bus 傳能。',source:'https://www.ti.com/tool/TIDM-1007'}
];
const engine=root.PELabEngineering||(typeof require!=='undefined'?require('./engineering-model.js'):null);
if(engine)defs.push(...engine.advanced);
function calculate(id,p){
 if(engine&&engine.advanced.some(d=>d.id===id))return engine.extraCalc(id,p);
 const d=defs.find(v=>v.id===id);if(!d||d.mode==='existing')throw new Error('No model');
 const mode=d.mode;
 if(mode==='dab'){
  const {vin,vout,n,fs,L,phi}=p;if(![vin,vout,n,fs,L,phi].every(Number.isFinite)||Math.min(vin,vout,n,fs,L)<=0||Math.abs(phi)>90)throw Error('Invalid input');
  const rad=phi*Math.PI/180,P=vin*n*vout*rad*(Math.PI-Math.abs(rad))/(2*Math.PI**2*fs*1000*L*1e-6);
  return {value:P,label:'理想傳輸功率',unit:'W',extra:[['方向',P>0?'A → B':P<0?'B → A':'零淨傳輸'],['相位差',phi+'°'],['反射電壓', (n*vout).toFixed(1)+' V']],x:phi};
 }
 if(mode==='pfc'){
  const {vac,bus,angle,power}=p;if(![vac,bus,angle,power].every(Number.isFinite)||Math.min(vac,bus,power)<=0||angle<0||angle>90)throw Error('Invalid input');
  if(bus<=Math.SQRT2*vac)throw Error('DC bus 必須高於 AC 輸入峰值');
  const vpk=Math.SQRT2*vac,inst=vpk*Math.sin(angle*Math.PI/180),D=1-inst/bus;
  return {value:D*100,label:'理想瞬時占空比',unit:'%',extra:[['AC 峰值',vpk.toFixed(1)+' V'],['整流瞬時電壓',inst.toFixed(1)+' V'],['理想輸入 RMS',(power/vac).toFixed(2)+' A（PF=1）']],x:angle};
 }
 const {vin,duty,n=1,buckMode='buck'}=p,D=duty/100;
 if(![vin,D,n].every(Number.isFinite)||vin<=0||D<=0||D>=1||n<=0||mode==='forward'&&D>.5)throw Error('Invalid operation');
 let M;if(mode==='ratio')M=d.sign*D/(1-D);else if(mode==='four')M=buckMode==='buck'?D:1/(1-D);else if(mode==='flyback')M=D/(n*(1-D));else M=D/n;
 const v=vin*M,extra=[['電壓增益 M',M.toFixed(3)],['輸出極性',v<0?'負電壓':'正電壓'],['工作區假設','CCM / 理想']];
 if(id==='bb')extra.push(['理想開關電壓',(vin+Math.abs(v)).toFixed(1)+' V']);
 if(mode==='flyback')extra.push(['理想 Vds',(vin+n*v).toFixed(1)+' V']);
 return {value:v,label:'理想輸出電壓',unit:'V',extra,x:duty};
}
root.PELabTopology={defs,calculate};if(typeof module!=='undefined')module.exports={defs,calculate};
})(typeof window==='undefined'?globalThis:window);
