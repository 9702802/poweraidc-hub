'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const file = ['focus-model.js', '../public/pelab-v2/focus-model.js']
  .map(name => path.resolve(__dirname, name)).find(f => fs.existsSync(f));
assert.ok(file, 'Missing focus-model.js');
const F = require(file);
const ctx = {window: {}};
vm.runInNewContext(fs.readFileSync(file, 'utf8'), ctx);
const browser = ctx.window.PEFocus;
const close = (actual, expected) => assert.ok(Number.isFinite(actual) &&
  Math.abs(actual - expected) <= 1e-10 * Math.max(1, Math.abs(expected)), actual + ' != ' + expected);
const counts = {};
let errors = 0;
function run(name, input) {
  counts[name] = (counts[name] || 0) + 1;
  const original = JSON.stringify(input);
  const result = F[name](input);
  assert.equal(JSON.stringify(result), JSON.stringify(browser[name](input)), name + ' UMD mismatch');
  assert.equal(JSON.stringify(input), original, 'input mutated');
  for (const value of Object.values(result)) if (typeof value === 'number') assert.ok(Number.isFinite(value));
  return result;
}
function reject(name, input) {
  assert.throws(() => F[name](input), RangeError, name + ' must validate ' + JSON.stringify(input));
  errors++;
}
assert.ok(Object.isFrozen(F.defaults));
assert.deepEqual(Object.keys(F.defaults).sort(), ['buffer','droop','pdb','plant','route','shelf','vpd']);
for (const [name, defaults] of Object.entries(F.defaults)) {
  assert.ok(Object.isFrozen(defaults));
  assert.deepEqual(run(name), F[name](defaults));
  for (const invalid of [null, [], '0', true]) reject(name,invalid);
  for (const key of Object.keys(defaults)) {
    for (const invalid of [-1, Infinity, NaN, null, '1', undefined]) reject(name,{[key]:invalid});
    if (key.endsWith('Pct') && key !== 'loadPct') {
      reject(name, {[key]: 0});
      reject(name, {[key]: 100.01});
    }
  }
}

// Linear V-I slope and overload. A horizontal characteristic is permitted.
assert.deepEqual(F.droop(),{slopeMOhm:5, outputV:49.6, currentA:80, powerKW:3.968, ratedKW:4.95, overload:false});
for (const fullLoadV of [46.5,49.5,50]) for (const ratedA of [2.5,100,1500]) {
  for (const loadPct of [0,25,80,100,100.05,125,200]) {
    const q = run('droop',{noLoadV:50,fullLoadV,loadPct,ratedA});
    close(q.outputV + q.currentA * q.slopeMOhm / 1000,50);
    close(q.currentA / ratedA,loadPct / 100);
    close(q.ratedKW * 1000,fullLoadV * ratedA);
    close(q.outputV * q.currentA,q.powerKW * 1000);
    assert.equal(q.overload,loadPct > 100);
    if (loadPct === 100) close(q.ratedKW,q.powerKW);
  }
}
for(const p of [{ratedA:0},{fullLoadV:0},{fullLoadV:55},{fullLoadV:25,loadPct:200}]) reject('droop',p);

// Constant receiving power, compensated LV drop and independent 800 V feed.
close(F.route().lineW,0.72);
close(F.route({railV:6}).lineW,50);
for (const railV of [6,12,48,50,51,54]) for (const demandKW of [0,0.5,3,120]) {
  for (const loopMOhm of [0,0.2,1.8]) for (const etaPct of [85,97,100]) {
    const q = run('route',{railV,demandKW,loopMOhm,etaPct});
    close(q.currentA * railV,demandKW * 1000);
    close(q.dropV,q.currentA * loopMOhm / 1000);
    close(q.sendV - q.dropV,railV);
    close(q.sendV * q.currentA,q.stageOutKW * 1000);
    close(q.lineW,q.currentA ** 2 * loopMOhm / 1000);
    close(q.inputA * 800,q.inputKW * 1000);
    close(q.inputKW * etaPct / 100,q.stageOutKW);
    close(q.totalW,q.stageW + q.lineW);
    close(q.inputKW * 1000,demandKW * 1000 + q.totalW);
    if(!demandKW) assert.equal(q.efficiencyPct,null);
    else close(q.efficiencyPct,etaPct * railV / q.sendV);
  }
}
for(const railV of [0,5,49,50.01,800]) reject('route',{railV});
reject('route',{demandKW:Number.MAX_VALUE});

// The upstream cap remains constant when modules fail.
for (const count of [0,2,6]) for (let failed=0;failed<=count;failed++) {
  for (const inputLimitKW of [0,10,30,40]) for (const etaPct of [95,100]) {
    for (const demandKW of [0,10,25,30]) {
      const q = run('shelf',{unitKW:5,count,failed,inputLimitKW,etaPct,demandKW});
      const cap = inputLimitKW * etaPct / 100;
      const label = kw => cap === kw ? 'both' : cap < kw ? 'input' : 'module';
      close(q.ratedKW,5 * count);
      close(q.inputCapKW,cap);
      close(q.availableKW,Math.min(cap,5 * count));
      assert.equal(q.limiter,label(5 * count));
      assert.equal(q.afterLimiter,label(5 * (count - failed)));
      close(q.afterRatedKW,5 * (count - failed));
      close(q.afterKW,Math.min(cap,q.afterRatedKW));
      close(q.marginKW + demandKW,q.availableKW);
      close(q.afterMarginKW + demandKW,q.afterKW);
      assert.equal(q.canSupply,q.availableKW >= demandKW);
      assert.equal(q.afterCanSupply,q.afterKW >= demandKW);
      close(q.requiredInputKW * etaPct / 100,demandKW);
    }
  }
}
assert.equal(F.shelf({unitKW:.1,count:3,inputLimitKW:.3,etaPct:100,failed:0}).limiter,'both');
for (const p of [{count:.5},{failed:7},{failed:1.5},{unitKW:0}]) reject('shelf',p);

// The pulse shortfall is in kW·ms (joules). Independent checks cover
// inadequate storage, inadequate recharge, equality, and a zero-width pulse.
for (const baseKW of [0,50]) for (const peakKW of [50,100]) for (const sourceKW of [50,75,100,150]) {
  for (const pulseMs of [0,100,250,500]) for (const usableWh of [0,1,10]) {
    for (const chargePct of [80,100]) for (const dischargePct of [90,100]) {
      const q = run('buffer',{baseKW,peakKW,sourceKW,pulseMs,periodMs:500,usableWh,chargePct,dischargePct});
      const drawJ = Math.max(0,peakKW - sourceKW) * pulseMs * 100 / dischargePct;
      const chargeJ = (sourceKW - baseKW) * (500 - pulseMs) * chargePct / 100;
      close(q.averageKW * 500,peakKW * pulseMs + baseKW * (500 - pulseMs));
      close(q.deficitKW * pulseMs,q.deliveredWh * 3600);
      close(q.drawWh * 3600,drawJ);
      close(q.recoverableWh * 3600,chargeJ);
      close(q.shortfallWh * 3600,Math.max(0,drawJ - chargeJ));
      close(q.capacityMarginWh,usableWh - drawJ / 3600);
      if (drawJ === 0) assert.equal(q.rechargeMs,0);
      else if (sourceKW === baseKW) assert.equal(q.rechargeMs,null);
      else close(q.rechargeMs * q.headroomKW * chargePct / 100,drawJ);
      assert.equal(q.canCover,usableWh * 3600 >= drawJ);
      assert.equal(q.canRecharge,chargeJ >= drawJ);
      assert.equal(q.sustainable,q.canCover && q.canRecharge);
    }
  }
}
const matched = F.buffer({baseKW:10,peakKW:30,sourceKW:20,chargePct:100,dischargePct:100,
  pulseMs:360,periodMs:720,usableWh:1});
assert.equal(matched.sustainable,true);
close(matched.rechargeMs,360);
close(matched.capacityMarginWh,0);
for(const p of [{sourceKW:49},{peakKW:49},{periodMs:0},{pulseMs:501}]) reject('buffer',p);

// Resistances are already for all phases together. Saved watts may be negative.
for (const currentA of [0,100,1000,1001]) for (const phases of [1,10,16]) {
  for (const aUOhm of [0,12,30]) for (const bUOhm of [0,12,30]) {
    const q = run('vpd',{aUOhm,bUOhm,currentA,phases});
    close(q.coreW,currentA * 0.8);
    close(q.aDropMV,currentA * aUOhm / 1000);
    close(q.bDropMV,currentA * bUOhm / 1000);
    close(q.aDropPct * 8,q.aDropMV);
    close(q.bDropPct * 8,q.bDropMV);
    close(q.aLossW,currentA**2 * aUOhm / 1e6);
    close(q.bLossW,currentA**2 * bUOhm / 1e6);
    close(q.savedW,q.aLossW - q.bLossW);
    close(q.phaseA * phases,currentA);
    close(q.phasePct,q.phaseA);
    assert.equal(q.minPhases,Math.ceil(currentA / 100));
    assert.equal(q.withinRating,currentA <= phases * 100);
  }
}
assert.equal(F.vpd({currentA:0.3,phaseRatedA:0.1}).minPhases,3);
for(const p of [{phases:0},{phases:1.5},{phaseRatedA:0},{coreV:0}]) reject('vpd',p);

// Every subset of the four PDB limits can bind. Fractional efficiency applies
// to the input limits only. When overloaded, only served power is converted.
for (const etaPct of [80,96,100]) for (let mask=1;mask<=15;mask++) for(const demandKW of [0,5,10,15]) {
  const names=['upstream','hotSwap','board','module'];
  const limits = names.filter((name,i)=>mask & (1<<i));
  const cap = bit => mask & bit ? 10 : 20;
  const q=run('pdb',{upstreamKW:cap(1)*100/etaPct,hotSwapKW:cap(2)*100/etaPct,boardKW:cap(4),
    unitKW:5,count:cap(8)/5,etaPct,demandKW});
  close(q.availableKW,10);
  close(q.upstreamOutKW,cap(1));
  close(q.hotSwapOutKW,cap(2));
  close(q.moduleOutKW,cap(8));
  assert.deepEqual(q.limits,limits);
  assert.equal(q.limiter,limits.length === 1 ? limits[0] : 'tie');
  close(q.inputKW * etaPct / 100,Math.min(demandKW,10));
  close(q.inputKW - q.lossW / 1000,Math.min(demandKW,10));
  close(q.marginKW,10-demandKW);
  assert.equal(q.canSupply,demandKW<=10);
}
assert.equal(F.pdb({count:0}).availableKW,0);
assert.equal(F.pdb({hotSwapKW:0}).inputKW,0);
for(const p of [{count:.2},{unitKW:0}]) reject('pdb',p);

// Thermal redundancy and hydraulic demand are separate quantities.
for(const count of [0,1,3,5]) for(let failed=0;failed<=count;failed++) {
  for (const racks of [1,10]) for(const liquidKW of [0,50,51]) for (const flowLpm of [0,140]) {
    const q=run('plant',{count,failed,racks,liquidKW,flowLpm});
    close(q.demandKW,racks * liquidKW);
    close(q.totalLpm,racks * flowLpm);
    assert.equal(q.remaining,count-failed);
    assert.equal(q.required,Math.ceil(racks*liquidKW/500));
    assert.equal(q.canSupply,count>=q.required);
    assert.equal(q.afterCanSupply,count-failed>=q.required);
    close(q.availableKW,count*500);
    close(q.afterKW,(count-failed)*500);
    close(q.marginKW,q.availableKW-q.demandKW);
    close(q.afterMarginKW,q.afterKW-q.demandKW);
    if(count) close(q.perCDULpm * count,q.totalLpm);
    else assert.equal(q.perCDULpm,null);
    if(count>failed) close(q.afterPerCDULpm * (count-failed),q.totalLpm);
    else assert.equal(q.afterPerCDULpm,null);
  }
}
assert.equal(F.plant({liquidKW:.1,racks:3,cduKW:.3}).required,1);
for(const p of [{racks:0},{racks:1.5},{failed:4},{count:.5},{failed:.5},{cduKW:0}]) reject('plant',p);
console.log('PASS: focus models, '+Object.values(counts).reduce((s,n)=>s+n,0)+' Node/browser parity cases '+
  JSON.stringify(counts)+', '+errors+' invalid inputs, LV cable balance, buffer cycles and all PDB bottlenecks');
