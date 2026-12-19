'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const file=['pulse-model.js','../public/pelab-v2/pulse-model.js']
  .map(f=>path.resolve(__dirname,f)).find(f=>fs.existsSync(f));
assert.ok(file,'pulse-model.js not found');
const {defaults,solve}=require(file), ctx={window:{}};
vm.runInNewContext(fs.readFileSync(file,'utf8'),ctx);
assert.equal(JSON.stringify(solve()),JSON.stringify(ctx.window.PEPulse.solve()));
assert.ok(Object.isFrozen(defaults));
const near=(a,b,eps=1e-9)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<=eps*Math.max(1,Math.abs(b)),a+' vs '+b);

// Direct step-delay benchmark. At t=20 the load has been at +100 A
// for 10 µs after a 10 µs rise. 1.5 mC gives 0.15 V, ESR adds 0.1 V.
const p={baseKW:4.8,railV:48,stepPct:100,riseUs:10,plateauUs:100,
  delayUs:30,rampUs:0,capMF:10,esrMOhm:1};
const delayed=solve(p), pt=delayed.sample(20);
near(pt.loadA,200);near(pt.sourceA,100);near(pt.deficitA,100);
near(pt.esrDropV,.1);near(pt.chargeMC,1.5);near(pt.capV,47.85);near(pt.voltageV,47.75);
near(delayed.peakChargeMC,3);near(delayed.peakKW,9.6);
near(delayed.sample(45).capV,47.7);near(delayed.sample(45).esrDropV,0);
near(delayed.sample(135).deficitA,-100);
near(delayed.sample(145).chargeMC,.125);near(delayed.sample(145).esrDropV,-.05);
near(delayed.sample(145).voltageV,48.0375);
near(delayed.maxV,48.05);near(delayed.minV,47.65);

// Long plateau: mean current-response delay is D+R/2. During unload
// with zero ESR, the capacitor recovers exactly without overshoot.
const avg=solve({...p,delayUs:5,rampUs:40,esrMOhm:0});
near(avg.peakChargeMC,2.5);near(avg.droopV,.25);near(avg.overshootV,0);
near(avg.sample(10).sourceA,100+100*.5*5*5/(10*40));
near(avg.sample(30).sourceA,150);
near(avg.sample(75).sourceA,200);
const standard=solve();
near(standard.minTimeUs,128);near(standard.maxTimeUs,448);
near(standard.minV,47.635041666666666);near(standard.maxV,48.000375);
assert(!standard.largeSignal&&!standard.invalid);

// Narrow triangular pulse, well below the uniform screen interval.
// When the entire pulse fits in the source window its mean is 1e-7.
const narrow=solve({...p,riseUs:.001,plateauUs:0,delayUs:1e4,rampUs:1e4,esrMOhm:0});
near(narrow.peakChargeMC,.0001);near(narrow.droopV,.00001);
near(narrow.peakSourceA,100.00001,1e-11);
near(narrow.sample(.001).loadA,200);
assert(narrow.samples.some(s=>s.tUs===.001&&s.loadA===200));
for (const obj of [{stepPct:0},{delayUs:0,rampUs:0}]) {
  const r=solve(obj);
  assert.equal(r.minV,48);assert.equal(r.maxV,48);assert.equal(r.peakChargeMC,0);
}
assert(solve({...p,capMF:.1}).largeSignal);
assert(solve({...p,capMF:.01}).invalid);
assert(!solve({...p,capMF:.1}).invalid);

// Independent oracle: sum of four shifted hinges and their primitives.
// The solver instead integrates the clipped linear segments by moments.
function oracle(t,p) {
  const {riseUs:r,plateauUs:l,rampUs:w,delayUs:d}=p;
  const knots=[0,r,r+l,2*r+l],sign=[1,-1,-1,1];
  function H(x,order) {
    if (x<=0)return 0;
    if (x>=2*r+l) return order===1 ? 0 : order===2 ? (l+r) : (l+r)*(x-r-l/2);
    return knots.reduce((v,k,i)=>v+sign[i]*Math.max(0,x-k)**order,0)/r/[1,1,2,6][order];
  }
  const base=p.baseKW*1e3/p.railV,di=base*p.stepPct*.01;
  const loadA=base+di*H(t,1);
  const sourceA=base+di*(w?(H(t-d,2)-H(t-d-w,2))/w:H(t-d,1));
  const chargeMC=di*(H(t,2)-(w?(H(t-d,3)-H(t-d-w,3))/w:H(t-d,2)))/1000;
  return {sourceA,loadA,chargeMC,voltageV:p.railV-chargeMC/p.capMF-(loadA-sourceA)*p.esrMOhm*.001};
}
let total=0;
for (const delayUs of [0,6,80]) for (const plateauUs of [0,5,90])
for (const rampUs of [0,5,60,180]) for (const esrMOhm of [0,.3,10])
for (const railV of [12,48,54]) {
  const test={...defaults,plateauUs,delayUs,rampUs,esrMOhm,railV};
  const r=solve(test);total++;
  assert(r.samples.length<550);
  let prev=-Infinity;
  for (const pt of r.samples) {
    assert(pt.tUs>prev);prev=pt.tUs;
    near(pt.loadA-pt.sourceA,pt.deficitA);
    assert(pt.chargeMC>=0);
    assert(pt.sourceA>=r.baseA-1e-9&&pt.sourceA<=r.peakA+1e-9);
    assert(pt.loadA>=r.baseA-1e-9&&pt.loadA<=r.peakA+1e-9);
  }
  near(r.sample(r.minTimeUs).voltageV,r.minV);
  near(r.sample(r.maxTimeUs).voltageV,r.maxV);
  near(r.sample(r.startUs).voltageV,railV);
  near(r.sample(r.signalEndUs).voltageV,railV);
  near(r.sample(r.endUs).voltageV,railV);
  for (let i=0;i<=500;i++) {
    const time=r.signalEndUs*i/500, expected=oracle(time,test), pt=r.sample(time);
    for(const k of Object.keys(expected))near(pt[k],expected[k]);
    assert(expected.voltageV>=r.minV-1e-8&&expected.voltageV<=r.maxV+1e-8);
    assert(expected.chargeMC<=r.peakChargeMC+1e-8);
    assert(expected.sourceA<=r.peakSourceA+1e-8);
  }
}
for (const name of Object.keys(defaults))for(const value of [-1,NaN,Infinity,null,'1',1e44])
  assert.throws(()=>solve({[name]:value}),RangeError);
for (const name of ['baseKW','riseUs','railV','capMF'])
  assert.throws(()=>solve({[name]:0}),RangeError);
assert.throws(()=>solve(null),RangeError);
assert.throws(()=>solve({riseUs:1e-8,rampUs:1e7}),RangeError);
assert.throws(()=>solve().sample(Infinity),RangeError);
console.log('PASS: '+total+' pulse cases, '+(501*total)+' independent waveform checks, narrow pulse, ESR extrema, validation and UMD parity');
