'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const file = ['./rack-model.js','../public/pelab-v2/rack-model.js']
  .map(name => path.resolve(__dirname, name)).find(f => fs.existsSync(f));
assert(file, 'Cannot locate rack-model.js');
const M = require(file);
const {shelf, bbu, cool, density} = M;
const close = (a,b) => assert(Number.isFinite(a) &&
  Math.abs(a-b) <= 1e-11 * Math.max(1,Math.abs(b)), a + ' != ' + b);
const bad = fn => assert.throws(fn, RangeError);
const browser = {window:{}};
vm.runInNewContext(fs.readFileSync(file, 'utf8'), browser);
assert(Object.isFrozen(M.defaults));

let rejected=0;
for (const fn of ['shelf','bbu','cool','density']) {
  const defaults=M.defaults[fn];
  assert(Object.isFrozen(defaults));
  assert.equal(JSON.stringify(M[fn]()), JSON.stringify(browser.window.PERack[fn]()));
  assert.deepEqual(M[fn](), M[fn](defaults));
  for(const input of [null,[],false,'']){bad(()=>M[fn](input));rejected++;}
  for(const key of Object.keys(defaults)) {
    for(const v of [null,undefined,NaN,-Infinity,Infinity,'3',true]) {
      bad(()=>M[fn]({[key]:v}));
      rejected++;
    }
  }
}

// 8 kW output, 2 kW/module derated to 1.6 kW. Five required plus two
// redundant occupies seven slots, on two four-position shelves.
const p={demandKW:8,moduleKW:2,deratePct:20,spares:2,slots:4,failed:2,etaPct:80};
const s=shelf(p);
assert.deepEqual([s.required,s.installed,s.shelves,s.totalSlots,s.emptySlots],[5,7,2,8,1]);
assert.equal(s.online,5); assert.equal(s.marginKW,0);
close(s.perModuleKW,8/7); close(s.perOnlineKW,1.6); close(s.normalPct,100*5/7);
close(s.afterPct,100); assert(s.canSupply); close(s.lossW,2000); close(s.inputKW,10);
const overloaded=shelf({...p,failed:3});
assert.equal(overloaded.shortfall,1); assert(!overloaded.canSupply);
close(overloaded.afterPct,125); close(overloaded.marginKW,-1.6);
const unavailable=shelf({...p,failed:40});
assert.equal(unavailable.online,0); assert.equal(unavailable.afterPct,null);
assert.equal(unavailable.perOnlineKW,null); assert.equal(unavailable.marginKW,-8);
assert(!unavailable.canSupply);
assert.equal(shelf({...p,demandKW:8.000001}).required,6);
assert.equal(shelf({...p,demandKW:.1+.2,moduleKW:.1,deratePct:0}).required,3);

// A large battery cannot carry demand if the converter trips on power.
// A powerful converter may also run out of energy before the target time.
const battery={demandKW:10,minutes:6,unitKWh:1,unitKW:2,etaPct:80,usablePct:80,
  sohPct:75,spares:1,installed:5};
const q=bbu(battery);
close(q.neededKWh,1); close(q.perUnitKWh,.48); assert.equal(q.byEnergy,3);
assert.equal(q.byPower,5); assert.equal(q.limiter,'power'); assert.equal(q.recommended,6);
assert(q.meetsTarget); close(q.runtimeMin,14.4);
assert(!q.afterCanSupply); assert(!q.afterMeetsTarget); assert.equal(q.afterMin,0);
assert(q.afterKWh > q.neededKWh); close(q.afterKW,8);
const short=bbu({...battery,minutes:30});
assert.equal(short.limiter,'energy'); assert.equal(short.byEnergy,11);
assert(short.canSupply); assert(!short.meetsTarget); close(short.runtimeMin,14.4);
const both=bbu({...battery,minutes:14.4});
assert.equal(both.limiter,'both'); assert(both.meetsTarget);
const none=bbu({...battery,installed:0});
assert.equal(none.availableKW,0); assert.equal(none.availableKWh,0);
assert.equal(none.runtimeMin,0); assert(!none.afterMeetsTarget);
const exact=bbu({...battery,minutes:60,demandKW:.1+.2,unitKW:.1,unitKWh:.1,
  etaPct:100,usablePct:100,sohPct:100,installed:4});
assert.equal(exact.required,3); assert(exact.afterMeetsTarget); close(exact.afterMin,60);

// A 1 kg/s coolant with 4 kJ/(kg K) absorbs 20 kW in 5 K.
// At 1 L/s, 60 kPa requires 60 W hydraulic, 120 W electrical at 50%.
const therm={heatKW:25,capturePct:80,inletC:21,flowLpm:60,cpKJ:4,
  rhoKgL:1,limitC:26,dropKPa:60,pumpPct:50};
const t=cool(therm);
close(t.liquidKW,20); close(t.airKW,5); close(t.massKgS,1); close(t.deltaC,5);
close(t.outletC,26); close(t.requiredLpm,60); assert(t.withinLimit);
close(t.hydraulicW,60); close(t.pumpW,120);
assert(!cool({...therm,flowLpm:59.99}).withinLimit);
const dry=cool({...therm,capturePct:0,dropKPa:0});
assert.equal(dry.pumpW,0); assert.equal(dry.deltaC,0);
assert.equal(dry.requiredLpm,0); close(dry.airKW,25);
const all=cool({...therm,capturePct:100,flowLpm:30});
assert.equal(all.airKW,0); close(all.deltaC,12.5); close(all.requiredLpm,75);
close(all.pumpW,60); assert.equal(all.marginC,-7.5);

// A one-inch cube has 0.016387064 L volume.
const d=density({powerKW:1,widthMM:25.4,heightMM:25.4,depthMM:25.4,massKg:2});
close(d.volumeL,.016387064); close(d.volumeIn3,1); close(d.wPerIn3,1000);
close(d.wPerKg,500); close(d.kWPerL,1/.016387064);
close(density().volumeL,1);
close(density().wPerIn3,49.161192);

let counts={shelf:0,bbu:0,cool:0,density:0};
for(const demandKW of [.1,2.2,10,36,100,150]) for(const deratePct of [0,10,77.5])
for(const spares of [0,1,2]) for(const failed of [0,1,2,5,2000]) for(const slots of [1,4,6]) {
  const a=shelf({demandKW,deratePct,spares,failed,slots});
  assert(a.required*a.usableKW>=demandKW-1e-9);
  assert((a.required-1)*a.usableKW<demandKW-1e-9);
  assert.equal(a.totalSlots,a.shelves*slots); assert(a.emptySlots<slots);
  assert.equal(a.redundant-a.shortfall,a.online-a.required);
  assert.equal(a.canSupply,a.marginKW>=0);
  close(a.inputKW*1000,demandKW*1000+a.lossW);
  close(a.perModuleKW*a.installed,demandKW);
  if(a.online)close(a.perOnlineKW*a.online,demandKW);
  counts.shelf++;
}
for(const demandKW of [.25,3,12,150]) for(const minutes of [.5,4,60])
for(const etaPct of [75,100]) for(const usablePct of [65,100])
for(const sohPct of [60,90,100])for(const installed of [0,1,5,50,200]) {
  const b=bbu({demandKW,minutes,etaPct,usablePct,sohPct,installed});
  close(b.neededKWh*60,demandKW*minutes);
  assert.equal(b.canSupply,b.availableKW>=demandKW);
  assert.equal(b.meetsTarget,b.canSupply && b.availableKWh>=b.neededKWh-1e-10);
  assert.equal(b.afterMeetsTarget,b.afterCanSupply && b.afterKWh>=b.neededKWh-1e-10);
  assert.equal(b.afterMeetsTarget,installed>=b.recommended);
  assert(b.afterMin <= b.runtimeMin);
  if(b.canSupply)close(b.runtimeMin*demandKW/60,b.availableKWh);
  if(b.afterCanSupply)close(b.afterMin*demandKW/60,b.afterKWh);
  counts.bbu++;
}
for(const heatKW of [1,8,30,125]) for(const capturePct of [0,45,99,100])
for(const flowLpm of [1,10,40,120]) for(const cpKJ of [3.2,4.18])
for(const rhoKgL of [1,1.05]) {
  const a=cool({heatKW,capturePct,flowLpm,cpKJ,rhoKgL});
  close(a.liquidKW+a.airKW,heatKW);
  close(a.deltaC*a.massKgS*cpKJ,a.liquidKW);
  close(a.requiredLpm/60*rhoKgL*cpKJ*10,a.liquidKW);
  assert.equal(a.withinLimit,flowLpm>=a.requiredLpm-1e-10);
  close(a.pumpW*.60,a.hydraulicW);
  counts.cool++;
}
for(const widthMM of [1,25.4,100])for(const heightMM of [1,40,100])
for(const depthMM of [20,300,600])for(const powerKW of [1,4,20])for(const massKg of [.5,6]) {
  const d=density({widthMM,heightMM,depthMM,powerKW,massKg});
  close(d.volumeIn3*d.wPerIn3,powerKW*1000);
  close(d.volumeL*d.kWPerL,powerKW);
  close(d.wPerKg*massKg,powerKW*1000);
  close(d.wPerIn3,d.kWPerL*16.387064);
  counts.density++;
}

const invalid={
  shelf:[{demandKW:0},{moduleKW:0},{deratePct:-1},{deratePct:100},{slots:0},
    {slots:3.1},{failed:-1},{failed:.5},{etaPct:0},{etaPct:101},{spares:1.1},
    {spares:-1},{spares:Number.MAX_SAFE_INTEGER},{moduleKW:1e-20}],
  bbu:[{demandKW:0},{minutes:0},{unitKWh:0},{unitKW:0},{etaPct:0},{etaPct:101},
    {usablePct:0},{usablePct:110},{sohPct:0},{sohPct:101},{spares:0.4},
    {spares:-1},{installed:-1},{installed:1.2},{unitKWh:1e-30}],
  cool:[{heatKW:0},{capturePct:-1},{capturePct:101},{inletC:-273.15},{inletC:35},
    {flowLpm:0},{limitC:20},{cpKJ:0},{rhoKgL:0},{dropKPa:-1},{pumpPct:0},
    {pumpPct:101},{flowLpm:1e-320}],
  density:[{powerKW:0},{widthMM:-1},{heightMM:0},{depthMM:0},{massKg:0},{widthMM:1e308}]
};
for(const [fn,cases] of Object.entries(invalid)) for(const item of cases) {
  bad(()=>M[fn](item)); rejected++;
}
console.log('PASS: rack model, '+Object.entries(counts).map(([k,v])=>v+' '+k).join(', ')+
  ', '+rejected+' invalid inputs, unit checks, failure conditions and UMD parity');
