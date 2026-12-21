// PE.LAB • fixed-frequency, ideal diode converters with constant capacitor voltages.
// All inputs use SI units. Phase, duty and conduction times are fractions of T.
(function (root, factory) {
  'use strict';
  const api = factory();
  root.PE46 = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(globalThis, function () {
  'use strict';

  const types = ['buck', 'boost', 'inverting', 'flyback', 'forward', 'buck2', 'boost2', 'sepic'];

  function positive(value, name) {
    if (!Number.isFinite(value) || value <= 0) {
      throw new RangeError(name + ' 必須是大於 0 的有限數值');
    }
    return value;
  }

  // R is the total load. With N equal phases, each phase sees N·R.
  // The flyback inductance is referred to the primary, n = Ns/Np.
  function stage(p) {
    if (!p || !types.includes(p.type)) throw new RangeError('不支援的電路拓撲');
    const { type, d, fs, l, l2 } = p;
    if (!Number.isFinite(d) || d <= 0 || d >= 1) throw new RangeError('占空比須介於 0 和 1 之間');
    if (type === 'forward' && d > 0.5) throw new RangeError('正激式採等匝復磁繞組，占空比上限為 50%');
    positive(fs, '切換頻率');
    positive(l, '電感');
    const phases = type === 'buck2' || type === 'boost2' ? 2 : 1;
    const buck = type === 'buck' || type === 'buck2' || type === 'forward';
    const boost = type === 'boost' || type === 'boost2';
    const sepic = type === 'sepic';
    const n = type === 'flyback' || type === 'forward' ? positive(p.n, '匝數比') : 1;
    const leq = sepic ? 1 / (1 / l + 1 / positive(l2, '第二顆電感')) : l;
    const q = 1 - d;
    const kcrit = buck ? q : boost ? d * q * q : (q / n) ** 2;
    const scale = 2 * leq * fs / phases;
    const rcrit = positive(scale / kcrit, '臨界負載電阻');
    return { phases, buck, boost, sepic, n, scale, rcrit };
  }

  function critical(p) {
    return stage(p).rcrit;
  }

  function solve(p) {
    const { phases, buck, boost, sepic, n, scale, rcrit } = stage(p);
    const { type, vin, d, fs, l, l2, r } = p;
    positive(vin, '輸入電壓');
    positive(r, '負載電阻');
    const T = 1 / fs;
    const atBoundary = Math.abs(r - rcrit) <= rcrit * (1e-9 + Number.EPSILON);
    const mode = atBoundary ? 'BCM' : r < rcrit ? 'CCM' : 'DCM';
    const k = scale / r;

    // off counts diode conduction only. Volt-second and charge balance give
    // off·(d+off) = K for buck, d·off² = K·(d+off) for boost in DCM.
    let off = 1 - d;
    if (mode === 'DCM') {
      if (buck) off = 2 * k / (d + Math.hypot(d, 2 * Math.sqrt(k)));
      else if (boost) off = k / (2 * d) + Math.hypot(k / (2 * d), Math.sqrt(k));
      else off = n * Math.sqrt(k);
    }
    const active = mode === 'DCM' ? d + off : 1;
    const idle = 1 - active;
    const magnitude = buck ? n * vin * d / active
      : boost ? vin * active / off : n * vin * d / off;
    const vo = type === 'inverting' ? -magnitude : magnitude;
    const io = magnitude / r;
    const po = magnitude * io;

    // il is phase A current, primary-referred iLm for flyback, or iL1 for SEPIC.
    const vOn = buck ? n * vin - vo : vin;
    const vOff = buck ? -vo : boost ? vin - vo : -magnitude / n;
    const delta = vOn * d * T / l;
    const triangle = delta * active / 2;
    const avg = sepic ? po / vin : mode !== 'CCM' ? triangle
      : buck ? io / phases : boost ? po / (vin * phases) : n * io / off;
    const min = avg - triangle;
    const peak = min + delta;

    // Uncoupled SEPIC, Vc1 = Vin. Positive iL2 runs from ground to the diode
    // anode. Only iL1+iL2 vanishes at the boundary. Equal and opposite currents
    // may persist in IDLE. See doi:10.3390/s21227434, Eq. (14), with M = 0.
    const delta2 = sepic ? vin * d * T / l2 : 0;
    const min2 = sepic ? (mode === 'CCM' ? io - delta2 / 2 : -min) : 0;
    if (![T, off, magnitude, io, po, delta, avg, peak, delta2, min2].every(Number.isFinite)
        || off <= 0 || idle < 0 || delta <= 0 || po <= 0) {
      throw new RangeError('參數超出可計算範圍');
    }

    // Half-open intervals, with switching instants assigned to the new state.
    function leg(u) {
      // Wrapping a small negative phase or shifting B by 1/2 can round to 1.
      if (u === 1) u = 0;
      if (u > 0 && Math.abs(u - d) <= 2 * Number.EPSILON) u = d;
      else if (u > d && idle > 0 && Math.abs(u - active) <= 2 * Number.EPSILON) u = active;
      const state = u < d ? 'ON' : u < active ? 'OFF' : 'IDLE';
      const ramp = u === d ? 1 : u < d ? u / d : u < active ? (active - u) / off : 0;
      return { state, ramp, il: min + delta * ramp };
    }

    function sample(phase) {
      if (!Number.isFinite(phase)) throw new RangeError('相位必須是有限數值');
      const u = phase - Math.floor(phase);
      const { state, il, ramp } = leg(u);
      const second = phases === 2 ? leg(u < 0.5 ? u + 0.5 : u - 0.5) : null;
      const state2 = second ? second.state : 'IDLE';
      const i2 = second ? second.il : min2 + delta2 * ramp;
      const sum = il + i2;
      const pwm = Number(state === 'ON');
      const pwm2 = Number(state2 === 'ON');
      const vl = pwm ? vOn : state === 'OFF' ? vOff : 0;
      // The forward probe is on the secondary, before the output choke.
      // The inverting switch node swings below ground during diode conduction.
      const vsw = buck ? vl + vo : type === 'inverting' ? vl : vin - vl;
      const path = sepic ? sum : il;
      const iq = pwm ? (type === 'forward' ? n * il : path) : 0;
      const id = state === 'OFF' ? (type === 'flyback' ? il / n : path) : 0;
      return { state, pwm, il, vsw, i2, sum, state2, pwm2, iq, id, vl };
    }

    return { vo, io, po, avg, peak, min, delta, off, idle, mode, ccm: mode !== "DCM", rcrit, T, sample };
  }

  return { solve, critical };
});

globalThis.PELabModel=globalThis.PE46;

/* Full-bridge LLC and bidirectional CLLLC. RMS sine-reference phasors, referred
   to the driving side until converted back to physical terminal quantities. */
;(()=>{
'use strict'
const defs=globalThis.Lab47||(globalThis.Lab47={})
const PI=Math.PI, tau=2*PI, k=2*Math.SQRT2/PI
const add=([a,b],[c,d])=>[a+c,b+d]
const sub=([a,b],[c,d])=>[a-c,b-d]
const mul=([a,b],[c,d])=>[a*c-b*d,b*c+a*d]
const div=([a,b],[c,d])=>[(a*c+b*d)/(c*c+d*d),(b*c-a*d)/(c*c+d*d)]
const scale=([a,b],f)=>[a*f,b*f]
const mag=([a,b])=>Math.hypot(a,b)
const resonance=(l,c)=>1/(tau*Math.sqrt(l*1e-6*c*1e-9))/1000
const sourceFr=(p,dual)=>dual?(p.dir==='BA'?resonance(p.l2,p.c2):resonance(p.l1,p.c1)):resonance(p.lr,p.cr)
const rounded=a=>Number(a.toPrecision(5))
const common=[['TI · SLUP263 · FHA','https://e2e.ti.com/cfs-file/__key/communityserver-discussions-components-files/196/slup263.pdf#page=7']]
function definition(dual){
 const fields=t=>[
   ['vin',t('驅動端 Vin','Drive Vin'),'V',1,1000,1,dual?200:300],
   ['fs',t('開關頻率 fs','Frequency fs'),'kHz',1,10000,1,dual?140:180,25,500],
   ['lm',t('磁化電感 Lm','Magnetizing Lm'),'µH',1,2000,1,100,5,500],
   ...(dual?[
    ['l1','Lr1 · A','µH',1,200,.5,20],['c1','Cr1 · A','nF',1,500,1,50],
    ['l2','Lr2 · B','µH',1,200,.5,20],['c2','Cr2 · B','nF',1,500,1,50]
   ]:[['lr',t('諧振電感 Lr','Series Lr'),'µH',1,200,.5,20],['cr',t('諧振電容 Cr','Series Cr'),'nF',1,500,1,50]]),
   ['q',t('負載品質因數 Q','Loaded Q'),'',.03,4,.01,.45],
   ['n',t('匝比 Ns/Np','Ratio Ns/Np'),'',.025,5,.005,dual?1:.25,.05,2]
 ]
 const switches=t=>dual?[['dir',t('功率方向','Power flow'),[['AB','A → B'],['BA','B → A']],'AB']]:[]
 const presets=t=>[
   ...[.55,1,1.25].map(f=>[f===1?'fs = fr':f+' fr',p=>({...p,fs:f*sourceFr(p,dual)})]),
   ...(dual?[[t('反向','Reverse'),p=>({...p,dir:'BA'})]]:[[t('輕載','Light load'),p=>({...p,q:.12})],[t('重載','Heavy load'),p=>({...p,q:1.25})]])
 ]
 function solve(p,t){
   if(fields(t).some(([key,,,min,max])=>!Number.isFinite(p[key])||p[key]<min||p[key]>max)
      ||(dual&&!['AB','BA'].includes(p.dir)))throw new RangeError(t('請檢查諧振槽參數及功率方向。','Check tank parameters and power direction.'))
   const rev=dual&&p.dir==='BA', n=p.n, ratio=rev?1/n:n
   const w=tau*p.fs*1000, fr=sourceFr(p,dual), fn=p.fs/fr
   const la=(dual?p.l1:p.lr)*1e-6, ca=(dual?p.c1:p.cr)*1e-9
   const lb=dual?p.l2*1e-6:0, cb=dual?p.c2*1e-9:0
   const xa=w*la-1/(w*ca), xb=dual?w*lb-1/(w*cb):0
   const zm=[0,w*p.lm*1e-6*(rev?n*n:1)]
   // Equivalent AC resistance referred to drive winding, including turns ratio.
   const rac=Math.sqrt(rev?lb/cb:la/ca)/p.q
   const zout=[rac,(rev?xa:xb)/(ratio*ratio)]
   const zp=div(mul(zm,zout),add(zm,zout))
   const zin=add([0,rev?xb:xa],zp)
   const v1=[k*p.vin,0], idrv=div(v1,zin), vmRef=mul(idrv,zp)
   const imRef=div(vmRef,zm), ioutRef=div(vmRef,zout)
   const ia=rev?scale(ioutRef,-n):idrv, ib=rev?scale(idrv,-1):scale(ioutRef,1/n)
   const vm=rev?scale(vmRef,1/n):vmRef, im=rev?scale(imRef,n):imRef
   const vca=mul(ia,[0,-1/(w*ca)]),vcb=dual?mul(ib,[0,-1/(w*cb)]):[0,0]
   const vo=mag(ioutRef)*rac*ratio/k, power=mag(ioutRef)**2*rac
   const gain=vo/(ratio*p.vin), rdc=rac*(ratio/k)**2
   const phi=Math.atan2(zin[1],zin[0]),deg=phi*180/PI
   const phasors={v1,idrv,ia,ib,vm,im,vca,...(dual?{vcb}:{})}
   const band=Math.abs(fn-1)<1e-8?'fs = fr':fn<1?'fs < fr':'fs > fr'
   const region=Math.abs(deg)<1e-6?t('阻性','resistive'):deg>0?t('感性','inductive'):t('容性','capacitive')
   const direction=rev?'B→A':'A→B'
   // Breakpoints mark the drive transitions and drive-current zeros, not SR timing.
   const marks=[0,.5,1]
   let start=phi/tau
   if(start<0)start+=.5
   if(start>1e-10&&start<.5-1e-10)marks.splice(1,1,start,.5,start+.5)
   const bands=marks.slice(1).map((v,i)=>{
     const u=(v+marks[i])/2
     return (u<.5?'+V':'−V')+' · '+(Math.sin(tau*u-phi)>0?'+I':'−I')
   })
   function sample(u){
     const a=tau*u, sn=Math.SQRT2*Math.sin(a),cs=Math.SQRT2*Math.cos(a)
     const s={vdrv:u<.5?p.vin:-p.vin}
     for(const key in phasors){const [re,im]=phasors[key];s[key]=re*sn+im*cs}
     const idx=marks.findIndex(edge=>edge>u)-1
     const i=idx<0?0:idx
     s.state=bands[i]
     const mid=(marks[i]+marks[i+1])/2
     s.info=((mid<.5?1:-1)*Math.sin(tau*mid-phi)>0?
       t('橋壓與驅動電流同向，能量進入諧振槽。','Drive voltage and current have the same sign. Energy enters the tank.'):
       t('橋壓與驅動電流反向，能量暫時回到電源。','Opposite polarities return energy to the source in this interval.'))
     return s
   }
   const notes=[
     t('全橋以 ±Vin、50% 占空比激勵。橋壓方波保留原形，諧振槽採基波近似法（FHA），其餘電壓與電流為正弦估算。','A full bridge drives ±Vin at 50% duty. Only bridge excitation is square. Tank voltages and currents use the first harmonic approximation (FHA).'),
     t('fr 為驅動側單一串聯支路的諧振頻率。輸入阻抗相角為正時電流落後，負時電流超前。區間按橋壓極性與驅動電流過零切分。','fr is the driving series branch resonance. Positive input impedance angle means current lags. Negative means it leads. Intervals track bridge polarity and drive-current zeros.'),
     'fr = 1 / (2π√(Lr Cr)) · Q = √(Lr/Cr) / Rac · M = Vo / (a Vin) · Rac = 8 Rdc / (π² a²)',
     t('a 是接收端與驅動端的匝數比。改動 Q 或槽參數會改變等效負載。','a is the receiving-to-driving turns ratio. Q and tank parameters set the equivalent load.')+' Rdc ≈ '+rounded(rdc)+' Ω · Ir,rms ≈ '+rounded(mag(idrv))+' A · Po ≈ '+rounded(power)+' W.',
     ...(dual?[t('A 側為 Lr1、Cr1 及 Lm，B 側為 Lr2、Cr2。反向時 Vin、Q 改以 B 側定義，接收側按理想整流等效。兩支路失諧時，fs = fr 不保證增益為 1。','Lr1, Cr1 and Lm are on A. Lr2 and Cr2 are on B. In reverse, Vin and Q refer to B. The receiving bridge acts as an ideal rectifier. Detuned branches can give non-unity gain at fs = fr.'),
       t('iA、iB 固定以 A 往 B 為正，iLm 由 A 側磁化支路上端流向下端。Ir 由當下驅動橋流入槽路。','iA and iB are positive from A toward B. iLm flows down the A-side shunt. Ir points from the active drive bridge into the tank.')]:[]),
     t('理想穩態，忽略高次諧波、整流死區、寄生和損耗。輕載或遠離諧振時精度下降。阻抗相角無法單獨判定 ZVS、ZCS 或實際整流導通時間。','Ideal steady state omits higher harmonics, dead time, parasitics and loss. Light load and off-resonance operation reduce accuracy. Phase alone cannot establish ZVS, ZCS or rectifier timing.')
   ]
   return {
     mode:(dual?direction+' · ':'')+band+' · '+region, T:1/(p.fs*1000),marks,bands,sample,
     metrics:[...(dual?[['fr A',resonance(p.l1,p.c1),'kHz'],['fr B',resonance(p.l2,p.c2),'kHz']]:[['fr',fr,'kHz'],['fs / fr',fn,'']]),
       ['M · FHA',gain,''],['∠Zin',deg,'°'],['Vo',vo,'V'],dual?['P A→B',rev?-power:power,'W']:['Ir RMS',mag(idrv),'A']],
     traces:[['vdrv','Vbr','V'],['v1','V₁','V'],['idrv','Ir','A'],['ia','iA','A'],['ib','iB','A'],['im','iLm','A'],['vm','vLm','V'],['vca',dual?'vCr1':'vCr','V'],...(dual?[['vcb','vCr2','V']]:[])],
     views:[[t('橋壓與槽電流','Drive and tank'),['vdrv','idrv','im']],[t('基波與相位','Fundamental'),['vdrv','v1','idrv']],[t('兩側電流','Winding currents'),['ia','im','ib']],[t('槽內電壓','Tank voltages'),dual?['vca','vm','vcb']:['v1','vca','vm']]],
     notes
   }
 }
 return {name:dual?'CLLLC':'LLC',title:t=>dual?t('雙向 CLLLC 諧振','Bidirectional CLLLC'):t('全橋 LLC 諧振','Full-bridge LLC'),fields,switches,presets,solve,
  sources:dual?[['TI · SLLA644','https://www.ti.com/document-viewer/lit/html/SLLA644/GUID-C54EB648-CF7A-4A7F-802E-101BB04E85A3'],['Electronics · Fig. A7–A9','https://www.mdpi.com/2079-9292/13/23/4748']]:common}
}
defs.llc=definition(false)
defs.clllc=definition(true)
})()

;(()=>{
'use strict'
const defs=globalThis.Lab47||(globalThis.Lab47={})
const rad=Math.PI/180
const norm=u=>u-Math.floor(u)
const bounds=xs=>[0,...xs.filter(x=>x>1e-12 && x<1-1e-12)
 .sort((a,b)=>a-b).filter((x,i,z)=>!i||x-z[i-1]>1e-12),1]
const check=(def,p,t)=>{
 for(const [k,label,unit,lo,hi] of def.fields(t)){
  if(!Number.isFinite(p[k])||p[k]<lo||p[k]>hi)throw new RangeError(label+' '+lo+' – '+hi+' '+unit)
 }
}
const sign=x=>x>0?'+':'−'
const rd=x=>+x.toPrecision(4)
defs.dab={
 name:'DAB',
 title:t=>t('雙主動橋','Dual active bridge'),
 fields:t=>[
  ['vin',t('A 側 VA','Bus VA'),'V',1,1200,5,400],
  ['vout',t('B 側 VB','Bus VB'),'V',1,1200,5,200],
  ['n',t('匝比 Ns/Np','Ratio Ns/Np'),'',.025,20,.025,.5,.05,3],
  ['fs',t('切換頻率 fₛ','Frequency fₛ'),'kHz',1,2000,1,100,10,400],
  ['l',t('串聯電感 L','Series L'),'µH',.1,1000,.1,40,1,150],
  ['phi',t('相移 φ','Phase shift φ'),'°',-90,90,.5,30]],
 presets:t=>[
  [t('正向','Forward'),p=>({...p,phi:30})],
  [t('零相移','In phase'),p=>({...p,phi:0})],
  [t('反向','Reverse'),p=>({...p,phi:-30})],
  [t('失配環流','Mismatch'),p=>({...p,vin:400,vout:160,n:.5,phi:0})]],
 solve(p,t){
  check(defs.dab,p,t)
  const A=p.vin,B=p.vout/p.n,L=p.l*1e-6,T=.001/p.fs
  const phi=p.phi*rad,del=p.phi/360
  const marks=bounds([.5,norm(del),.5+del])
  const segments=[]
  let halfVolt=0
  for(let i=0;i<marks.length-1;i++){
   const a=marks[i],b=marks[i+1],q=(a+b)/2
   const va=q<.5?A:-A,vb=norm(q-del)<.5?B:-B,vl=va-vb
   const di=vl*T*(b-a)/L
   if(a<.5)halfVolt+=di
   segments.push({a,b,va,vb,vl,di,state:'A'+sign(va)+' · B'+sign(vb)})
  }
  // i(u+1/2)=-i(u) selects the periodic solution with zero DC offset.
  let start=-halfVolt/2,ms=0,peak=0
  for(const s of segments){
   const end=start+s.di
   s.i0=start
   ms+=(s.b-s.a)*(start*start+start*end+end*end)/3
   peak=Math.max(peak,Math.abs(start),Math.abs(end))
   start=end
  }
  const power=A*B*phi*(Math.PI-Math.abs(phi))*T/(2*Math.PI*Math.PI*L)
  const mode=phi>0?t('正向 A → B','Forward A → B'):phi<0?t('反向 B → A','Reverse B → A'):peak>1e-10?t('零淨功率 · 環流','Zero P · circulating'):t('零淨功率','Zero power')
  function sample(u){
   u=norm(u)
   const s=segments.find(x=>u<x.b)||segments[0]
   const {va,vb,vl,state}=s,il=s.i0+s.di*(u-s.a)/(s.b-s.a)
   const pa=va*il,pb=vb*il,ia=pa/A,ib=pb/p.vout
   const info=vl===0?t('兩側電壓相抵，串聯電流保持不變。','Equal bridge voltages hold current constant.'):vl>0?t('vL 為正，電感電流往正方向增加。','Positive vL ramps the signed current up.'):t('vL 為負，電感電流往負方向變化。','Negative vL ramps the signed current down.')
   return {va,vb,vl,il,ia,ib,pa,pb,state,info}
  }
  return {T,mode,marks,bands:segments.map(s=>s.state),sample,
   metrics:[[t('淨功率','Net power'),power,'W'],['iL RMS',Math.sqrt(ms),'A'],['|iL| pk',peak,'A'],['VB′ / VA',B/A,''],['IA avg',power/A,'A'],['IB avg',power/p.vout,'A']],
   traces:[['va','vA','V'],['vb','vB′','V'],['vl','vL','V'],['il','iL','A'],['ia','iA','A'],['ib','iB','A'],['pa','pA','W'],['pb','pB','W']],
   views:[[t('橋壓與電流','Bridges'),['va','vb','il']],[t('電感電壓','Inductor'),['va','vl','il']],[t('埠電流','Port currents'),['il','ia','ib']],[t('瞬時功率','Instant power'),['pa','pb','il']]],
   notes:[
    t('單相移 SPS，雙橋各為 50% 方波。φ > 0 時 A 橋超前，平均功率由 A 到 B。n = Ns/Np，vB′ = vB/n。','SPS with two 50% square waves. A leads for positive φ, sending net power to B. n = Ns/Np, vB′ = vB/n.'),
    t('vL = vA − vB′，iL 往 B 為正，以半週反對稱條件積分。iA 正值表示 A 端取電，iB 正值表示向 B 端送電。','Integrate vL = vA − vB′ with half-wave antisymmetry. Positive iL points toward B. Positive iA draws from A, positive iB supplies B.'),
    t('φ 以弧度代入。','Use φ in radians. ')+' P = VA·(VB/n)·φ(π − |φ|) / (2π² fₛ L).',
    t('φ = 0 時若折算電壓不等，仍有環流。採理想變壓器與一次側串聯電感，忽略磁化電流、死區和元件電容，無法判定實際 ZVS。','At φ = 0 a voltage mismatch still causes circulating current. Ideal transformer and primary-referred series L. Magnetizing current, dead time and device capacitance are omitted. ZVS is not evaluated.')]
  }
 },
 sources:[['TI · SPS / SLLA644','https://www.ti.com/document-viewer/lit/html/SLLA644/GUID-C54EB648-CF7A-4A7F-802E-101BB04E85A3'],['Imperix · SPS power','https://imperix.com/white-papers/high-resolution-pwm-requirements-for-wbg-power-converters/'],['TI · TIDA-010054','https://www.ti.com/tool/TIDA-010054']]
}

// Unity-PF, steady-state switching solutions. The instantaneous current target
// is conductance times rectified voltage, so the zero-crossing limit is finite.
const inPeak=p=>Math.SQRT2*p.vac
const lineV=(p,deg)=>Math.abs(Math.sin(deg*rad))<1e-13?0:inPeak(p)*Math.sin(deg*rad)
const pCrit=(p,v)=>p.vac*p.vac*(1-v/p.bus)/(2*p.l*1e-6*p.fs*1e3)
const pfcPreset=(p,k)=>{
 const angle=lineV(p,p.angle)===0?45:p.angle
 const control=k===1?'bcm':'fixed'
 const power=k===1?p.power:rd(k*pCrit(p,Math.abs(lineV(p,angle))))
 return {...p,angle,power,control,domain:'hf'}
}
function pfcPoint(p,deg){
 const vac=lineV(p,deg),v=Math.abs(vac),sgn=Math.sign(vac)
 const D=1-v/p.bus,L=p.l*1e-6,G=p.power/(p.vac*p.vac)
 const fcrit=D/(2*L*G)
 const f=p.control==='bcm'?fcrit:p.fs*1000
 const mean=v*G
 const ratio=f/fcrit
 const mode=!v?'ZERO':Math.abs(ratio-1)<1e-10?'BCM':ratio>1?'CCM':'DCM'
 const active=mode==='DCM'?Math.sqrt(ratio):1
 const d=D*active,off=(1-D)*active
 const delta=v*d/(f*L)
 const min=mode==='CCM'?Math.max(0,mean-delta/2):0
 return {vac,v,sgn,D,f,fcrit,mean,mode,active,d,off,delta,min,max:min+delta}
}
defs.pfc={
 name:'PFC',
 title:t=>t('升壓型功率因數校正','Boost power factor correction'),
 fields:t=>[
  ['vac',t('市電 Vac','Line Vac'),'V rms',40,480,1,230,85,265],
  ['bus',t('直流母線 Vbus','DC bus'),'V',100,1200,5,400,250,850],
  ['power',t('平均功率 P','Mean power P'),'W',.000001,1e10,5,1000,10,4000],
  ['angle',t('市電相角 θ','Line angle θ'),'°',0,360,1,45],
  ['l',t('電感 L','Inductor L'),'µH',1,10000,1,200,10,1000],
  ['fs',t('定頻 fₛ','Fixed fₛ'),'kHz',1,2000,1,100,10,300],
  ['hz',t('市電頻率','Mains'),'Hz',45,65,1,50]],
 switches:t=>[
  ['stage',t('整流','Stage'),[['bridge',t('橋式 Boost','Bridge boost')],['totem',t('圖騰柱','Totem pole')]],'bridge'],
  ['domain',t('時基','Time base'),[['hf',t('開關週期','Switching')],['line',t('市電包絡','Line cycle')]],'hf'],
  ['control',t('頻率','Frequency'),[['fixed',t('定頻','Fixed')],['bcm',t('臨界變頻','Variable BCM')]],'fixed']],
 presets:t=>[
  ['CCM',p=>pfcPreset(p,1.7)],['BCM',p=>pfcPreset(p,1)],['DCM',p=>pfcPreset(p,.4)],
  [t('負半週','Negative'),p=>({...p,angle:225,stage:'totem',domain:'hf'})],
  [t('全週期','Line cycle'),p=>({...p,angle:0,domain:'line',control:'fixed',power:rd(.6*pCrit(p,0))})]],
 solve(p,t){
  check(defs.pfc,p,t)
  if(!(p.bus>inPeak(p)))throw new RangeError(t('升壓母線需大於市電峰值 ','Set bus above the line peak of ')+rd(inPeak(p))+' V.')
  const tp=p.stage==='totem',line=p.domain==='line',bcm=p.control==='bcm'
  const ref=pfcPoint(p,p.angle),zero=!ref.v
  const T=line?1/p.hz:1/ref.f
  const marks=[]
  if(line){
   const shifts=[0,90,180,270]
   const sinCross=p.bus*(1-p.power/pCrit(p,0))/inPeak(p)
   if(!bcm&&sinCross>1e-12&&sinCross<1-1e-12){
    const a=Math.asin(sinCross)/rad
    shifts.push(a,180-a,180+a,360-a)
   }
   for(const x of shifts)marks.push(norm((x-p.angle)/360))
  }else if(!zero)marks.push(ref.d,ref.active)
  const edges=bounds(marks)
  const local=ref.mode==='ZERO'?t('過零','Zero crossing'):ref.mode
  const spans=line?edges.slice(1).map((end,i)=>{
   const deg=(p.angle+180*(edges[i]+end))%360,z=pfcPoint(p,deg)
   return {state:sign(z.vac)+' '+z.mode+(deg%180<90?' ↗':' ↘'),mode:z.mode}
  }):[]
  const lineModes=[...new Set(spans.map(x=>x.mode))]
  const mode=line?lineModes.join(' / '):local
  function sample(u){
   u=norm(u)
   const deg=line?(p.angle+360*u)%360:p.angle
   const z=line?pfcPoint(p,deg):ref
   const {vac,v,sgn,d,off,min,mean,max,active,delta,f}=z
   const neg=sgn<0,sg=neg?'−':'+'
   const charge=v>0&&u<d,release=v>0&&!charge&&u<active
   const il=line?mean:charge?min+delta*u/d:release?min+delta*(active-u)/off:0
   const iac=sgn*il
   const pwm=line?d:+charge,rect=line?off:+release
   const vl=line?0:charge?v:release?v-p.bus:0
   const sw=v-vl,vsw=tp&&neg?p.bus-sw:sw
   const low=tp&&neg?rect:pwm,high=tp&&neg?pwm:rect
   const ibus=line?v*mean/p.bus:rect*il
   const state=line?spans[edges.findIndex(x=>x>u)-1].state:v===0?t('市電過零','Line zero'):sg+' '+(charge?'ON':release?'OFF':'IDLE')
   const info=v===0?t('零點採零電流極限，未模擬換向。','Zero-current limit at the crossing. Commutation is omitted.'):line?t('市電相角 ','Line angle ')+rd(deg)+'° · '+z.mode+' · '+rd(f/1000)+' kHz':charge?(tp?(neg?'QH':'QL')+' · ':'')+t('電感儲能，母線電容供電。','Inductor charges. Bus capacitor feeds load.'):release?t('電感放能，電流流入直流母線。','The falling current supplies the DC bus.'):t('電流為零，兩條路徑皆截止。','Both paths block after current falls to zero.')
   return {vac,il,iac,vl,vsw,ibus,pwm,rect,low,high,imin:min,imax:max,iref:mean,freq:f/1000,duty:100*d,inst:vac*iac,state,info}
  }
  const hfViews=[[t('開關與電流','Switching'),['pwm','il','vsw']],[t('輸入與輸出','Line and bus'),['vl','iac','ibus']],[t('導通時序','Conduction'),['low','high','il']]]
  const lineViews=[[t('市電與功率','Line power'),['vac','iac','inst']],[t('電流包絡','Envelope'),['imax','iref','imin']],[t('占空比與頻率','PWM profile'),['duty','freq','ibus']]]
  const traces=line?[['vac','vAC','V'],['iac','iAC','A'],['inst','pAC','W'],['imax','iL pk','A'],['iref','iL avg','A'],['imin','iL min','A'],['duty','D','%'],['freq','fₛ','kHz'],['ibus','iBus','A']]:[['pwm','PWM',''],['il','iL','A'],['vsw','vSW','V'],['vl','vL','V'],['iac','iAC','A'],['ibus','iBus','A'],['low',tp?'QL':'Q',''],['high',tp?'QH':'D',''],['rect','Rect',''],['vac','vAC','V']]
  const metrics=line?[[t('平均功率','Mean P'),p.power,'W'],['Iac RMS',p.power/p.vac,'A'],['Vac pk',inPeak(p),'V'],['Ibus avg',p.power/p.bus,'A'],['fₛ min',bcm?pfcPoint(p,90).f/1000:p.fs,'kHz'],['fₛ max',bcm?pfcPoint(p,0).f/1000:p.fs,'kHz']]:
    [['|vAC|',ref.v,'V'],['D',zero?0:ref.d*100,'%'],['iL avg',ref.mean,'A'],['iL pk',ref.max,'A'],['fₛ',ref.f/1000,'kHz'],['IDLE',zero?100:(1-ref.active)*100,'%']]
  const bands=edges.slice(1).map((end,i)=>sample((end+edges[i])/2).state)
  return {mode,metrics,T,marks:edges,bands,sample,traces,views:line?lineViews:hfViews,
   notes:[
    t('假設平均線電流與市電同相，iAC,avg = vAC·P/Vac²。定頻預設會依所選相角調整功率。BCM 依瞬時輸入變頻，忽略定頻欄位。','Assume unity displacement factor with iAC,avg = vAC·P/Vac². Fixed-frequency presets change power for the selected phase. BCM varies frequency and ignores fixed fₛ.'),
    t('D₀ = 1 − |vAC|/Vbus，fcrit = D₀·Vac²/(2LP)。定頻若 fₛ < fcrit，DCM 的 D = D₀√(fₛ/fcrit)，其餘 D = D₀。','D₀ = 1 − |vAC|/Vbus, fcrit = D₀·Vac²/(2LP). When fₛ < fcrit use D = D₀√(fₛ/fcrit) in DCM, else D = D₀.'),
    line?t('市電包絡從 θ 開始，箭頭表示 |vAC| 上升或下降。線電流、功率和母線電流取每個開關週期的平均值，RMS 不含高頻漣波。過零點占空比與頻率採單側極限。','Line envelope starts at θ. Arrows indicate the slope of |vAC|. Line current, power and bus current are switching averages. RMS excludes switching ripple. Duty and frequency use the one-sided limit at zero.'):t('開關週期固定市電相角。iL 及 vL 以整流方向為正，iAC 含市電極性。過零顯示零電流，週期用鄰近頻率極限。','Switching view freezes line phase. iL and vL follow the rectified path. iAC is signed. At zero the display uses zero current and the limiting period.'),
    tp?t('理想單相圖騰柱。正半週 QL 儲能，負半週 QH 儲能。DCM 假設防逆流，vSW 對母線負端量測。','Ideal totem pole. QL charges in the positive half-cycle and QH in the negative. Reverse current is blocked in DCM. vSW refers to the negative bus.'):t('橋式整流後接理想 Boost。Q、D 波形顯示導通區間。','Ideal diode bridge followed by Boost. Q and D traces indicate conduction.'),
    t('未模擬電流迴路、換向死區、開關頻率上限、母線漣波和畸變。開關頻率須遠高於市電頻率才適用。','No current loop, commutation dead time, frequency limits, bus ripple or distortion. Requires switching much faster than the mains.')]
  }
 },
 sources:[['TI · PFC / SLUAAO8','https://www.ti.com/document-viewer/lit/html/sluaao8'],['TI · TIDM-1007','https://www.ti.com/tool/TIDM-1007'],['onsemi · PFC Handbook','https://www.onsemi.com/pub/collateral/hbd853-d.pdf']]
}
})()

;(()=>{
 'use strict'
 const defs=globalThis.Lab47||(globalThis.Lab47={})
 const modes={
   psfb:['PSFB','相移全橋','Phase-shifted full bridge'],
   fullbridge:['PWM Full Bridge','脈寬調變全橋','PWM full bridge'],
   halfbridge:['PWM Half Bridge','脈寬調變半橋','PWM half bridge'],
   pushpull:['Push-Pull','中心抽頭推挽式','Center-tapped push-pull']
 }
 const buckSource=['TI · SLVA057 §2','https://www.ti.com/lit/an/slva057/slva057.pdf']
 const bridgeSource=['TI · SLUA107A Fig. 3–4','https://www.ti.com/lit/an/slua107a/slua107a.pdf']
 const pushSource=['TI · SBAA872','https://www.ti.com/document-viewer/lit/html/SBAA872/GUID-A0DC621C-78DB-4A8A-8CD9-12E557354071']
 const psfbSource=['TI · SLUP414','https://www.ti.com/lit/pdf/slup414']
 for(const [id,[name,zh,en]] of Object.entries(modes)){
   const ps=id==='psfb', half=id==='halfbridge', push=id==='pushpull'
   // D is the rectified duty fraction on each half-period of the transformer.
   const duty=p=>ps?p.phi/180:p.d/100
   const equivalent=p=>({type:'buck',vin:p.vin*p.n*(half ? .5 : 1),d:duty(p),fs:2e3*p.fs,l:p.l*1e-6,r:p.r})
   const fields=t=>[
     ['vin',t('輸入 Vin','Input Vin'),'V',1,800,1,push?24:300],
     ps?['phi',t('橋臂相移 φ','Leg shift φ'),'°',1,179,1,90]:['d',t('整流占空比 D','Rectified D'),'%',1,99,1,50],
     ['fs',t('原邊頻率 fₛ','Primary fₛ'),'kHz',1,2000,1,100,5,500],
     ['n',t('匝比 Ns/Np','Turns Ns/Np'),'',.05,10,.01,push?1:half?.4:.2,.05,2],
     ['l',t('輸出電感 L','Output L'),'µH',.01,5000,.1,25,.1,200],
     ['r',t('負載電阻 R','Load R'),'Ω',.000001,2e7,.1,push?3:6,.1,60]
   ]
   const presets=t=>[
     ...[['CCM',.5],['BCM',1],['DCM',2.25]].map(([mode,k])=>[mode,p=>({...p,r:globalThis.PE46.critical(equivalent(p))*k})]),
     ...(ps?[[t('小相移 45°','Shift 45°'),p=>({...p,phi:45})],[t('大相移 135°','Shift 135°'),p=>({...p,phi:135})]]:[])
   ]
   function solve(p,t){
     for(const [key,label,unit,min,max] of fields(t)){
       if(!Number.isFinite(p[key])||p[key]<min||p[key]>max)throw new RangeError(label+' · '+min+' – '+max+' '+unit)
     }
     const b=equivalent(p),z=globalThis.PE46.solve(b),d=b.d
     const T=1/(p.fs*1000), peakV=p.vin*(half ? .5 : 1)
     const active=d/2, end=z.mode==='DCM'?(d+z.off)/2:.5
     const marks=z.mode==='DCM'?[0,active,end,.5,.5+active,.5+end,1]:[0,active,.5,.5+active,1]
     const bands=[t('正向','Pos.'),t('續流','Free'),...(z.idle?[t('歸零','Idle')]:[]),t('反向','Neg.'),t('續流','Free'),...(z.idle?[t('歸零','Idle')]:[])]
     const stateNames=[t('正半週傳能','Positive drive'),t('負半週傳能','Negative drive'),t('輸出續流','Freewheel'),t('電流歸零','Idle')]
     const details=[
       t('一次側正向激磁，整流電壓高於輸出，電感電流上升。','Positive primary drive raises the output choke current.'),
       t('一次側反向激磁，全波整流仍向輸出傳能。','Reversed primary drive still sends power through the full-wave rectifier.'),
       t('一次側電壓為零，輸出電感經二次側續流，電流下降。','With zero primary voltage the output choke freewheels and its current falls.'),
       t('電感電流已歸零，整流器截止，輸出電容維持負載。','The choke current is zero. Rectifiers block and the output capacitor supplies the load.')
     ]
     function sample(u){
       if(!Number.isFinite(u))throw new RangeError(t('相位需為有限值。','Use a finite phase.'))
       u-=Math.floor(u)
       const neg=u>=.5, base=neg ? .5 : 0
       // Match the exact edge values exposed by marks, including the second half.
       const on=u<base+active, dead=u>=base+end
       const v=2*(u-base), ramp=on?v/d:dead?0:Math.max(0,Math.min(1,(2*end-v)/z.off))
       const il=z.min+z.delta*ramp
       const side=on?(neg?-1:1):0
       const ga=+(ps?!neg:side===1),gb=+(ps?neg===on:side===-1)
       const vp=side*peakV, vr=on?b.vin:dead?z.vo:0
       const ix=on?+neg:dead?3:2
       return {state:stateNames[ix],info:details[ix],ga,gb,vp,vr,il,vl:vr-z.vo,ip:side*p.n*il,free:+(ix===2),idle:+dead}
     }
     const notes=[
       ps?t('A、B 為兩橋臂上管指令，占空比皆為 50%。B 落後 A 角度 φ，兩橋臂異態時傳能，理想 D = φ/180°。','A and B are upper-switch commands at 50% duty. B lags A by φ. Opposite states transfer power with ideal D = φ/180°.')
       :t('G+、G− 各驅動一個極性的傳能脈衝，相差半週期。每個脈衝寬度為 D·T/2。','G+ and G− command opposite primary polarities half a cycle apart. Each pulse lasts D·T/2.'),
       push?t('n = Ns/Np，以單邊一次繞組及有效二次繞組計。Vp 是相對於固定同名端的單邊繞組電壓。','n = Ns/Np uses one primary half and the active secondary. Vp is the signed voltage on one primary half.')
       :half?t('n = Ns/Np，假設分壓電容完全平衡，傳能時 Vp = ±Vin/2。','n = Ns/Np. Balanced split capacitors give Vp = ±Vin/2 during power transfer.')
       :t('n = Ns/Np，以有效二次繞組計。一次繞組傳能時 Vp = ±Vin。','n = Ns/Np uses the active secondary. During transfer the primary sees Vp = ±Vin.'),
       t('整流後以 2fₛ 的降壓級求解。CCM 與 BCM 下 Vo = n·|Vp,pk|·D，Rcrit = 4Lfₛ/(1−D)。DCM 另依電感伏秒與負載電荷平衡求解。','The rectified stage acts as a buck at 2fₛ. In CCM and BCM, Vo = n·|Vp,pk|·D and Rcrit = 4Lfₛ/(1−D). DCM follows choke volt-second and load charge balance.'),
       t('整流節點 Vr 位於電感前端。空檔期電感電流保持零，Vr = Vo。iP* 只計傳能時折算至原邊的負載電流。','Vr is the rectifier node before the choke. At zero-current idle, Vr = Vo. iP* includes only the reflected load component during transfer.'),
       t('假設全波二極體整流與固定輸出電容電壓。忽略磁化、環流、漏感換流、死區、占空比損失與寄生，無法據此判斷 ZVS。','Assumes full-wave diode rectification and constant output capacitor voltage. Omits magnetizing and circulating currents, leakage commutation, dead time, duty loss and parasitics. ZVS is not evaluated.')
     ]
     return {
       mode:z.mode,T,marks,bands,sample,notes,critical:z.rcrit,
       metrics:[['Vo',z.vo,'V'],['Po',z.po,'W'],['D',100*d,'%'],['iL min',z.min,'A'],['iL peak',z.peak,'A'],['Rcrit',z.rcrit,'Ω']],
       traces:[['ga',ps?'A high':'G+',''],['gb',ps?'B high':'G−',''],['vp','Vp','V'],['vr','Vr','V'],['il','iL','A'],['vl','vL','V'],['ip','iP*','A'],['free','Free',''],['idle','Idle','']],
       views:[[t('傳能與電流','Power transfer'),['vp','vr','il']],[t('一次側驅動','Primary drive'),['ga','gb','vp']],[t('電感伏秒','Choke V·s'),['vr','vl','il']],[t('負載折算','Load reflection'),['vp','ip','il']],[t('續流與空檔','Freewheel & idle'),['free','idle','il']]]
     }
   }
   defs[id]={name,title:t=>t(zh,en),fields,presets,solve,sources:[push||half?pushSource:bridgeSource,...(ps?[psfbSource]:[]),buckSource]}
 }
})();

;(()=>{
'use strict'
const defs=globalThis.Lab47||(globalThis.Lab47={})
const names={four:'4-SW Buck–Boost',npc:'NPC Buck',flying:'Flying Cap'}
const sources={
 four:[['TI · SLUP346','https://www.ti.com/lit/ml/slup346/slup346.pdf'],['TI · SLYT765','https://www.ti.com/lit/an/slyt765/slyt765.pdf']],
 npc:[['Imperix · TN129','https://imperix.com/doc/implementation/balancing-of-npc-converters']],
 flying:[['TI · SLYT807','https://www.ti.com/lit/an/slyt807/slyt807.pdf']]
}
function make(id){
 const four=id==='four',fc=id==='flying',N=fc?2:1
 const title=t=>four?t('四開關非反相升降壓','Four-switch non-inverting buck–boost'):
  fc?t('飛跨電容三電平降壓','Flying-capacitor three-level buck'):t('中點箝位三電平降壓','Neutral-point clamped three-level buck')
 const fields=t=>[
  ['vin',t('輸入電壓 Vin','Input Vin'),'V',1,800,1,48,1,100],
  ['d',t('占空比 D','Duty D'),'%',1,99,1,four?40:25],
  ['fs',t('切換頻率 fs','Frequency fs'),'kHz',1,5000,1,200,10,600],
  ['l',t('電感 L','Inductance L'),'µH',.01,10000,.1,10,.1,100],
  ['r',t('負載 R','Load R'),'Ω',1e-6,1e12,.1,3,.1,60]
 ]
 const switches=t=>[
  ...(four?[['region',t('運作區','Region'),[['buck','Buck'],['boost','Boost']],'buck']]:[]),
  ['sync',t('整流策略','Rectification'),[['dem',t('零電流截止','Zero-current cut-off')],['forced',t('強制同步','Forced synchronous')]],'dem']
 ]
 function conditions(p){
  const T=1e-3/p.fs,L=p.l*1e-6,D=p.d/100
  const boost=four&&p.region==='boost'
  // h is the fraction of one inductor ripple period at the upper voltage.
  const flat=!four&&D===.5
  const b=Number(!four&&D>.5)
  const h=four?D:flat?0:2*D-b
  const k0=2*L*N/T
  const crit=flat?null:four?k0/(boost?D*(1-D)**2:1-D):k0*(b+h)/(h*(1-h))
  return {T,L,D,boost,flat,b,h,k0,crit}
 }
 const presets=t=>[
  ...[['CCM',.5],['BCM',1],['DCM',2.25],[t('同步反向','Reverse iL'),2.25]].map(([label,factor],idx)=>[label,p=>{
   const q={...p,sync:idx===3?'forced':'dem'}
   if(!four&&q.d===50&&idx===0)return q
   if(!four&&(q.d===50||conditions(q).crit*factor>1e12))q.d=25
   return {...q,r:conditions(q).crit*factor}
  }]),
  ...(four?[]:[['D = 50%',p=>({...p,d:50})]])
 ]
 function solve(p,t){
  if(!p||!fields(t).every(([k,,,min,max])=>Number.isFinite(p[k])&&p[k]>=min&&p[k]<=max)||
    !['dem','forced'].includes(p.sync)||(four&&!['buck','boost'].includes(p.region)))
   throw new RangeError(t('請檢查數值範圍與整流策略。','Check parameter bounds and rectification.'))
  const {T,L,D,boost,flat,b,h,k0,crit}=conditions(p)
  const {vin:V,r:R}=p,forced=p.sync==='forced'
  const at=!flat&&Math.abs(R/crit-1)<=1e-9
  const light=!flat&&!at&&R>crit
  const dcm=light&&!forced
  let vo,avg,delta,off
  if(four){
   // Match the two-switch stage in the pure buck and boost regions.
   const z=globalThis.PE46.solve({type:p.region,vin:V,d:D,fs:1/T,l:L,r:R})
   vo=forced?(boost?V/(1-D):V*D):z.vo
   avg=vo/R/(boost?1-D:1)
   if(dcm)avg=z.avg
   delta=forced?(boost?V:V-vo)*D*T/L:z.delta
   off=dcm?z.off:1-h
  }else if(flat){
   vo=V/2;avg=vo/R;delta=0;off=1
  }else{
   // Upper / lower levels are (b+1)*V/2 and b*V/2. In discontinuous
   // operation K*m*(b+m)=h^2*(1-m), m=h/(h+off), K=2LNfs/R.
   // Solve for off directly to avoid subtractive cancellation near m=1.
   if(dcm){
    const k=k0/R,a=h-k*b/h,c=k*(1+b),root=Math.hypot(a,2*Math.sqrt(c))
    off=a>=0?2*c/(root+a):(root-a)/2
   }else off=1-h
   vo=V/2*(b+h/(h+off));avg=vo/R
   delta=V/2*h*off/(h+off)*T/(N*L)
  }
  const low=at||dcm?0:avg-delta/2,peak=low+delta
  const active=dcm?h+off:1
  const mode=dcm?'DCM':at?'BCM':light?t('FCCM · 電流反向','FCCM · reverse'):flat?t('CCM · 無漣波','CCM · flat'):'CCM'
  const region=four?(boost?'Boost':'Buck'):flat?'½ Vin':b?'½ ↔ 1':'0 ↔ ½'
  const marks=[0]
  for(let i=0;i<N;i++){
   if(!flat){
    if(light&&forced)marks.push((i+h*(-low/delta))/N)
    marks.push((i+h)/N)
    if(light&&forced)marks.push((i+h+off*(peak/delta))/N)
    if(dcm)marks.push((i+active)/N)
   }
   marks.push((i+1)/N)
  }
  if(marks.some((x,i)=>!Number.isFinite(x)||(i&&x<=marks[i-1])))
   throw new RangeError(t('切換區間過短，請調整占空比或負載。','Timing resolution exceeded. Adjust duty or load.'))
  function sample(u){
   if(!Number.isFinite(u))throw new RangeError(t('請輸入有效的相位。','Enter a finite phase.'))
   u-=Math.floor(u)
   const i=fc&&u>=.5?1:0,x=N*u-i
   const on=!flat&&u<(i+h)/N,idle=dcm&&u>=(i+active)/N
   const il=flat?avg:idle?0:on?low+delta*x/h:low+delta*(active-x)/off
   const reverse=il<0
   let code,info,state,va=0,vb=0,vsw=0,ix=0,vl
   if(idle){
    state='IDLE'
    info=t('電流歸零後截止，輸出電容供電。','The inductor current is zero. The output capacitor supplies the load.')
   }
   if(four){
    // Gates 1/2 are the input half-bridge, 3/4 the output half-bridge.
    if(boost){
     code=idle?'1000':on?'1001':'1010'
     va=V;vb=idle?V:on?0:vo
     if(!idle)info=on?t('Q1、Q4 導通，電感電流上升。','Q1 and Q4 conduct. Inductor current rises.'):
        t('Q1、Q3 導通，電感電流下降。','Q1 and Q3 conduct. Inductor current falls.')
    }else{
     code=idle?'0010':on?'1010':'0110'
     va=idle?vo:on?V:0;vb=vo
     if(!idle)info=on?t('Q1、Q3 導通，電感電流上升。','Q1 and Q3 conduct. Inductor current rises.'):
        t('Q2、Q3 導通，電感電流下降。','Q2 and Q3 conduct. Inductor current falls.')
    }
    vl=va-vb
    if(!idle)state=boost?(on?'Q1 + Q4':'Q1 + Q3'):(on?'Q1 + Q3':'Q2 + Q3')
   }else{
    const level=flat?1:b+Number(on)
    vsw=idle?vo:level*V/2
    vl=vsw-vo
    if(idle)code='0000'
    else if(level===0||level===2){
     code=level===2?'1100':'0011'
     state=level===2?'VIN':'GND'
     info=level===2?t('切換節點接到輸入正端，電流上升。','The upper rail drives a rising current.'):
        t('切換節點接到地端，電流下降。','The lower rail drives a falling current.')
    }else if(fc){
     code=i?'0101':'1010'
     ix=i?-il:il
     state=i?'½ · Q2 Q4':'½ · Q1 Q3'
     info=ix===0?t('飛跨電容電流為零。','The flying-capacitor current is zero.'):
       ix>0?t('電流流入飛跨電容正端，電容充電。','Current enters the positive plate and charges the capacitor.'):
       t('電流流出飛跨電容正端，電容放電。','Current leaves the positive plate and discharges the capacitor.')
    }else{
     code='0110';ix=il;state='½ · Q2 Q3'
     info=reverse?t('電流由負載側流向母線中點。','Current returns to the DC midpoint.'):
      t('中點箝位，切換節點電壓為輸入的一半。','The midpoint clamps the switch node to half the input voltage.')
    }
   }
   if(reverse)state+=' · −iL'
   return {state,info,il,vl,idle:Number(idle),g1:+code[0],g2:+code[1],g3:+code[2],g4:+code[3],
    ...(four?{va,vb}:{vsw,ix})}
  }
  const gates=[1,2,3,4].map(i=>['g'+i,'Q'+i,''])
  const traces=[...(four?[['va','VA','V'],['vb','VB','V']]:[['vsw','Vsw','V'],['ix',fc?'iFly':'iMid','A']]),['vl','vL','V'],['il','iL','A'],...gates,['idle','IDLE','']]
  const views=[
   [t('電感波形','Inductor'),four?['va','vb','il']:['vsw','il','ix']],
   [t('電感伏秒','Volt-seconds'),['vl','il','idle']],
   [four?t('輸入橋臂','Input leg'):t('上方開關','Upper pair'),['g1','g2','il']],
   [four?t('輸出橋臂','Output leg'):t('下方開關','Lower pair'),['g3','g4','il']]
  ]
  const notes=[
   four?t('Q1、Q2 為輸入側上下開關，Q3、Q4 為輸出側上下開關。Buck 固定 Q3 導通，D 控制 Q1。Boost 固定 Q1 導通，D 控制 Q4。iL 由 VA 流向 VB 為正。','Q1/Q2 are the input upper/lower pair and Q3/Q4 the output upper/lower pair. Buck holds Q3 on and pulses Q1. Boost holds Q1 on and pulses Q4. Positive iL flows from VA to VB.'):
   fc?t('Q1 到 Q4 由上而下排列。外側與內側互補開關對的載波相差 180°。Q1、Q3 或 Q2、Q4 產生半母線電平。iFly 流入飛跨電容上端為正。','Q1 through Q4 run from top to bottom. The two complementary pairs use carriers 180° apart. Q1/Q3 and Q2/Q4 give redundant half-voltage states. Positive iFly enters the top plate.'):
   t('Q1 到 Q4 由上而下排列。Q1、Q2 接正端，Q2、Q3 箝至中點，Q3、Q4 接地。iMid 由中點流向電感為正。閘極訊號表示驅動命令。','Q1 through Q4 run from top to bottom. Q1/Q2 select the upper rail, Q2/Q3 the midpoint, and Q3/Q4 ground. Positive iMid exits the midpoint. Gate traces are commands.'),
   four?t('理想連續模式下，Buck 的 Vo = D Vin，Boost 的 Vo = Vin/(1−D)。只分析純降壓或純升壓，忽略混合區及控制器切換策略。','In continuous operation, buck Vo = D Vin and boost Vo = Vin/(1−D). Only the two pure regions are modeled. Mixed modulation and transition control are excluded.'):
   t('理想平衡在 Vin/2。令 b 為低區 0 或高區 1，h = 2D − b，m = 2Vo/Vin − b。CCM 時 m = h。DCM 時 (2NLfs/R)m(b+m) = h²(1−m)，N 為每週期電流脈波數。','Assume ideal Vin/2 balance. Let b be 0 below half duty or 1 above it, h = 2D − b and m = 2Vo/Vin − b. CCM gives m = h. DCM gives (2NLfs/R)m(b+m) = h²(1−m), where N counts current pulses per cycle.')+
    (fc?t('N = 2。電容漣波、預充及均壓控制未建模。',' N = 2. Capacitor ripple, precharge and balancing control are excluded.'):t('N = 1。中點視為外部穩壓，未模擬分壓電容漂移。',' N = 1. An externally regulated midpoint is assumed. Split-bus drift is excluded.')),
   ...(!four?[t('D = 50% 時，有限電阻負載的理想電流恆定，沒有有限臨界電阻。此時選 BCM、DCM 或同步反向會切至 D = 25%。','At 50% duty the ideal current is flat for a finite load, so no finite critical resistance exists. BCM, DCM or reverse-current presets then set D to 25%.')]:[]),
   t('零電流截止會在 iL 降為零時中止續流。強制同步允許負電流，負值表示瞬時反向。忽略死區、損耗、寄生與控制暫態。','Zero-current cut-off stops freewheeling at zero. Forced synchronization permits instantaneous negative current. Dead time, losses, parasitics and control dynamics are excluded.')
  ]
  return {mode:region+' · '+mode,metrics:[['Vo',vo,'V'],['Po',vo*vo/R,'W'],['ΔiL',delta,'A'],['iL avg',avg,'A'],['iL min',low,'A'],['iL max',peak,'A']],
   T,marks,bands:marks.slice(1).map((x,i)=>sample((marks[i]+x)/2).state),traces,views,sample,notes,...(flat?{}:{critical:crit})}
 }
 return {name:names[id],title,fields,switches,presets,solve,sources:sources[id]}
}
for(const id of ['four','npc','flying'])defs[id]=make(id)
})();

;(()=>{
'use strict'
const defs=globalThis.Lab47||(globalThis.Lab47={})
const fields=t=>[
 ['vin',t('輸入電壓 Vin','Input Vin'),'V',1,800,1,24,1,100],
 ['d',t('占空比 D','Duty D'),'%',1,95,0.5,40],
 ['fs',t('切換頻率 fₛ','Frequency fₛ'),'kHz',5,2000,1,200,5,500],
 ['l',t('第一電感 L₁','Inductor L₁'),'µH',1,1000,1,40,1,250],
 ['l2',t('第二電感 L₂','Inductor L₂'),'µH',1,1000,1,60,1,250],
 ['c1',t('傳能電容 C₁','Transfer C₁'),'µF',0.1,1000,0.1,47,0.1,100],
 ['r',t('負載電阻 R','Load R'),'Ω',0.001,2000000,0.1,12,0.1,100]
]
// With fixed capacitor voltages and no mutual inductance, these two
// stages have the same inductor slopes and average current magnitudes
// as SEPIC. Their nodes, capacitor polarities and input currents differ.
function operatingPoint(p){
 return {type:'sepic',vin:p.vin,fs:p.fs*1000,d:p.d/100,l:p.l*1e-6,l2:p.l2*1e-6,r:p.r}
}
const presets=()=>['CCM','BCM','DCM'].map((mode,j)=>[mode,p=>({
 ...p,r:globalThis.PE46.critical(operatingPoint(p))*[0.5,1,2.25][j]
})])
// Integrate the current into C1's positive plate. Remove its mean voltage
// after one cycle. Include extrema INSIDE ramps where current reverses.
function ripple(z,d,cap){
 const first=z.sample(0),last=z.sample(d)
 const scale=z.T/cap
 let q=0,mean=0,min=0,max=0
 function segment(a,b,ia,ib){
  const h=b-a,initial=q
  const v=u=>initial+(u-a)*(ia+(ib-ia)*(u-a)/(2*h))
  q=v(b)
  mean+=h*(initial+h*(2*ia+ib)/6)
  const mid=ia*ib<0?v(a-h*ia/(ib-ia)):q
  min=Math.min(min,q,mid)
  max=Math.max(max,q,mid)
  return v
 }
 const edge=z.mode==='DCM'?d+z.off:1
 const on=segment(0,d,-first.i2,-last.i2)
 const off=segment(d,edge,last.il,first.il)
 const idle=edge<1?segment(edge,1,first.il,first.il):off
 return {peakToPeak:(max-min)*scale,at:u=>((u<d?on(u):u<edge?off(u):idle(u))-mean)*scale}
}
function converter(cuk){
 return {
  name:cuk?'Ćuk':'Zeta',
  title:t=>cuk?t('反相雙電感','Inverting two-inductor'):t('非反相雙電感','Non-inverting two-inductor'),
  fields,presets,
  sources:[
   cuk?['TI · SLVAFJ7 · Fig. 1-8–1-18','https://www.ti.com/document-viewer/lit/html/slvafj7']:
       ['TI · SLVAFJ6 · Fig. 1-12–1-22','https://www.ti.com/document-viewer/lit/html/SLVAFJ6'],
   ['Sensors 21, 7434 · Table 2','https://www.mdpi.com/1424-8220/21/22/7434']
  ],
  solve(p,t){
   for(const [k,label,unit,lo,hi] of fields(t)){
    if(!p||!Number.isFinite(p[k])||p[k]<lo||p[k]>hi)throw new RangeError(label+' ('+lo+' – '+hi+' '+unit+')')
   }
   const op=operatingPoint(p),d=op.d
   const z=globalThis.PE46.solve(op),v=z.vo,vc=cuk?p.vin+v:v
   const rippleC=ripple(z,d,p.c1*1e-6)
   const marks=z.mode==='DCM'?[0,d,d+z.off,1]:[0,d,1]
   const info={
    ON:t('Q 導通，兩電感電流上升，二極體截止。','Q conducts. Both winding currents rise and D blocks.'),
    OFF:t('Q 截止，兩電感電流相加後流過二極體。','Q blocks. The sum of the winding currents flows through D.'),
    IDLE:t('Q、D 均截止。兩電感電流之和為零，個別電流可反向。','Q and D block. The two currents sum to zero and may circulate.')
   }
   function sample(u){
    const a=z.sample(u),sw=a.state==='ON'
    // A and B are the left and right terminals of the transfer capacitor.
    // vL2 follows the reference direction of iL2, opposite for Ćuk and Zeta.
    const va=cuk?p.vin-a.vl:a.vl,vb=cuk?va-vc:va+vc
    const icPos=sw?-a.i2:a.il
    return {state:a.state,info:info[a.state],pwm:a.pwm,il:a.il,i2:a.i2,sum:a.sum,
     iq:a.iq,id:a.id,ic:cuk?icPos:-icPos,iin:cuk?a.il:a.iq,
     vl:a.vl,vl2:a.vl,va,vb,vq:cuk?va:p.vin-va,vd:cuk?-vb:vb,
     dvc:rippleC.at(u-Math.floor(u))}
   }
   const notes=[
    cuk?t('Vo 為負。iL₁ 從輸入流向 A，iL₂ 從負輸出流向 B。C₁ 左端 A 為正，VC₁ ≈ Vin + |Vo|。','Vo is negative. iL₁ runs from the source to A. iL₂ runs from the negative output to B. The left terminal A of C₁ is positive, VC₁ ≈ Vin + |Vo|.'):
      t('Vo 為正。iL₁ 從 A 流向地，iL₂ 從 B 流向輸出。C₁ 右端 B 為正，VC₁ ≈ Vo。輸入電流只在 Q 導通時流動。','Vo is positive. iL₁ runs from A to ground, iL₂ from B to the output. The right terminal B of C₁ is positive, VC₁ ≈ Vo. Input current is pulsed.'),
    t('A、B 為 C₁ 左、右端。iC₁ 正向由 A 至 B。vD 為二極體逆向電壓。導通模式取決於 iL₁ + iL₂ 的谷值及零電流區間。','A and B are the left and right terminals of C₁. iC₁ runs from A to B. vD is reverse diode voltage. Mode is set by the valley and idle interval of iL₁ + iL₂.'),
    'Lₑ = L₁L₂ / (L₁ + L₂) · K = 2Lₑ fₛ / R · Rcrit = 2Lₑ fₛ / (1 − D)²',
    'CCM / BCM   |Vo| / Vin = D / (1 − D) · DCM   |Vo| / Vin = D / √K',
    t('獨立電感，理想開關與大電容。僅計算二極體電流中斷型 DCM。ΔvC₁ 由正極流入電流積分後去除平均值，未回授至電感電流。未計損耗、振鈴及其他斷續模式。','Independent inductors, ideal devices and small voltage ripple. Only diode-current DCM is modeled. ΔvC₁ integrates positive-plate current with the mean voltage removed and does not feed back to the inductor currents. Loss, ringing and other discontinuous modes are excluded.')
   ]
   if(rippleC.peakToPeak>0.1*vc)notes.unshift(t('估算的 C₁ 峰對峰漣波超過直流值的 10%，請檢查小漣波近似。','Estimated C₁ ripple exceeds 10% of its DC voltage. Check the small-ripple approximation.'))
   return {
    mode:z.mode,T:z.T,critical:z.rcrit,marks,bands:z.mode==='DCM'?['ON','OFF','IDLE']:['ON','OFF'],
    metrics:[['Vo',cuk?-v:v,'V'],['Po',z.po,'W'],['Rcrit',z.rcrit,'Ω'],['VC₁',vc,'V'],['ΔVC₁ pp',rippleC.peakToPeak,'V'],['IDLE',100*z.idle,'%']],
    traces:[['il','iL₁','A'],['i2','iL₂','A'],['sum','ΣiL','A'],['pwm','PWM',''],['iq','iQ','A'],['id','iD','A'],['ic','iC₁','A'],['iin','iIN','A'],['vl','vL₁','V'],['vl2','vL₂','V'],['va','vA','V'],['vb','vB','V'],['vq','vQ','V'],['vd','vD','V'],['dvc','ΔvC₁','V']],
    views:[[t('電感合成','Inductors'),['il','i2','sum']],[t('開關與二極體','Conduction'),['pwm','iq','id']],[t('傳能電容','Transfer capacitor'),['iin','ic','dvc']],[t('節點電壓','Node voltages'),['pwm','va','vb']],[t('元件電壓','Device voltages'),['vl','vq','vd']]],
    sample,notes
   }
  }
 }
}
defs.cuk=converter(true)
defs.zeta=converter(false)
})()
