const assert=require('node:assert/strict');
const {solve}=require('../public/pelab-v2/model.js');
const near=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol, a+' != '+b);
const buck=solve({type:'buck',vin:48,d:.25,fs:2e5,l:10e-6,r:2});
assert.ok(buck.ccm);near(buck.vo,12);near(buck.delta,4.5);near(buck.avg,6);near(buck.peak,8.25);
const b=solve({type:'buck',vin:48,d:.25,fs:2e5,l:10e-6,r:50});
assert.ok(!b.ccm);near(b.min,0);near(b.avg,b.io);near(b.sample(.99).il,0);near(b.sample(.99).vsw,b.vo);
const boost=solve({type:'boost',vin:24,d:.5,fs:100e3,l:50e-6,r:10});
assert.ok(boost.ccm);near(boost.vo,48);near(boost.delta,2.4);near(boost.avg,9.6);
const bd=solve({type:'boost',vin:24,d:.25,fs:200e3,l:5e-6,r:100});
assert.ok(!bd.ccm);near(bd.peak*bd.off/2,bd.io);near(bd.avg*24,bd.po);near(bd.sample(.99).vsw,24);
const boundaryR=2*10e-6*2e5/(1-.25);
const bc=solve({type:'buck',vin:48,d:.25,fs:2e5,l:10e-6,r:boundaryR});
near(bc.vo,12);near(bc.min,0);
let n=0;
for(const type of ['buck','boost'])for(const vin of [12,48,80])for(const d of [.05,.25,.8])for(const fs of [50e3,200e3,500e3])for(const l of [5e-6,10e-6,100e-6])for(const r of [1,6,100]){
 const x=solve({type,vin,d,fs,l,r});assert.ok(x.vo>0&&x.peak>=0&&x.off>0&&x.off<=1-d+1e-10);
 near(type==='buck'?x.avg:x.avg*vin/x.vo,x.io,1e-7);
 for(let j=0;j<100;j++){const y=x.sample(j/100);assert.ok(Number.isFinite(y.vsw)&&y.il>=0&&y.il<=x.peak+1e-8);}
 n++;
}
assert.throws(()=>solve({type:'buck',vin:0,d:.25,fs:2e5,l:1e-5,r:6}));
console.log('PASS: 486 operating-point sweeps (actual '+n+'), CCM/DCM, known values, boundary, power balance, samples, invalid input');
