const assert=require('node:assert/strict');
const {defs,calculate}=require('../public/pelab-v2/topology-model.js');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7*Math.max(1,Math.abs(b)),a+' != '+b);
const evalV=(id,p={})=>calculate(id,{vin:100,duty:40,n:2,...p}).value;
assert.equal(defs.length,19);
assert.equal(new Set(defs.map(d=>d.id)).size,19);
assert.equal(defs.filter(d=>d.mode==='existing').length,3);
near(evalV('bb'),-200/3);near(evalV('cuk'),-200/3);
near(evalV('sepic'),200/3);near(evalV('zeta'),200/3);
near(evalV('four',{buckMode:'buck'}),40);near(evalV('four',{buckMode:'boost'}),500/3);
near(evalV('flyback'),100/3);near(evalV('forward'),20);near(evalV('psfb'),20);
assert.equal(calculate('flyback',{vin:100,duty:40,n:2}).extra.at(-1)[1],'166.7 V');
assert.throws(()=>evalV('forward',{duty:51}));
assert.throws(()=>evalV('sepic',{duty:100}));
const dab={vin:400,vout:200,n:2,fs:100,L:40,phi:30};
near(calculate('dab',dab).value,25000/9);
near(calculate('dab',{...dab,phi:-30}).value,-25000/9);
near(calculate('dab',{...dab,phi:0}).value,0);
assert.throws(()=>calculate('dab',{...dab,L:0}));
const pfc={vac:230,bus:400,angle:90,power:1000};
near(calculate('pfc',pfc).value,(1-Math.SQRT2*230/400)*100);
near(calculate('pfc',{...pfc,angle:0}).value,100);
assert.throws(()=>calculate('pfc',{...pfc,vac:265,bus:350}));
let count=0;
for(const d of defs.filter(x=>x.mode!=='existing')){
 for(let i=0;i<=100;i++){
  const v=d.mode==='clllc'?calculate(d.id,{l1:1+i*.49,c1:20,l2:10,c2:20}):d.mode==='dab'?calculate(d.id,{...dab,phi:-90+180*i/100}):d.mode==='pfc'?calculate(d.id,{...pfc,angle:90*i/100}):calculate(d.id,{vin:100,n:2,duty:5+((d.mode==='forward'?50:90)-5)*i/100});
  assert.ok(Number.isFinite(v.value));count++;
 }
}
console.log('PASS: 19 definitions, ideal model checks, boundary rejection, '+count+' sweep points');
