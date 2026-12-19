'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const model = ['./aidc-model.js', '../public/pelab-v2/aidc-model.js']
  .map(p => require('node:path').resolve(__dirname, p)).find(p => fs.existsSync(p));
assert.ok(model, 'Missing aidc-model.js');
const { solve, hold, defaults, holdDefaults, capacity, capacityDefaults } = require(model);
const near = (a, b) => {
  assert.ok(Number.isFinite(a) && Number.isFinite(b));
  assert.ok(Math.abs(a - b) <= 2e-11 * Math.max(1, Math.abs(b)), a + ' != ' + b);
};

const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(model, 'utf8'), ctx);
assert.equal(JSON.stringify(ctx.window.PEAIDC.solve()), JSON.stringify(solve()));
assert.equal(JSON.stringify(ctx.window.PEAIDC.hold()), JSON.stringify(hold()));
assert.equal(JSON.stringify(ctx.window.PEAIDC.capacity()), JSON.stringify(capacity()));
assert.ok(Object.isFrozen(defaults) && Object.isFrozen(holdDefaults) && Object.isFrozen(capacityDefaults));

const ideal = { loadKW: 8, hvPct: 100, ibcPct: 100, vrPct: 100, directPct: 100, bypassPct: 100, loopMOhm: 0 };
for (const path of ['high', 'direct', 'dc', 'bypass']) {
  const m = solve({ ...ideal, path });
  near(m.efficiencyPct, 100);
  near(m.lossW, 0);
  near(m.lineA, path === 'dc' ? 20 : 10);
  near(m.stages.at(-1).outA, 10000);
  assert.deepEqual(m.stages.map(s => s.id), path === 'direct' ? ['hv', 'direct']
    : path === 'bypass' ? ['bypass','vr'] : ['hv', 'ibc', 'vr']);
}
const wiring = solve({ ...ideal, loopMOhm: 100 });
near(wiring.sourceV, 801);
near(wiring.dropV, 1);
near(wiring.sourceKW, 8.01);
near(wiring.wireW, 10);
near(wiring.efficiencyPct, 100 * 800 / 801);
near(solve({ loopMOhm: 0 }).efficiencyPct, 100 * 0.98 * 0.96 * 0.9);
near(solve({ path: 'direct', loopMOhm: 0 }).efficiencyPct, 100 * 0.98 * 0.87);
near(solve({ path: 'direct', directPct: 86.4 }).sourceKW, solve().sourceKW);
near(solve({ path: 'bypass', loopMOhm: 0 }).efficiencyPct, 100 * 0.97 * 0.90);
near(solve({ path: 'bypass', bypassPct: 94.08 }).sourceKW, solve().sourceKW);

let n = 0;
for (const loadKW of [0.01, 1, 8, 36, 120, 1000]) {
  for (const loopMOhm of [0, 0.5, 10, 100]) {
    for (const coreV of [0.6, 0.8, 1.2]) {
      for (const hvPct of [90, 97.8, 100]) {
        const inputs = { loadKW, loopMOhm, coreV, hvPct };
        const hi = solve(inputs);
        const dc = solve({ ...inputs, path: 'dc' });
        near(dc.lineA, hi.lineA * 2);
        near(dc.wireW, hi.wireW * 4);
        near(dc.conversionW, hi.conversionW);
        for (const m of [hi, dc, solve({ ...inputs, path: 'direct' }), solve({ ...inputs, path: 'bypass' })]) {
          near(m.wireW, m.lineA ** 2 * loopMOhm / 1000);
          near(m.sourceV * m.lineA, m.sourceKW * 1000);
          near(m.sourceKW * 1000, loadKW * 1000 + m.lossW);
          near(m.lossW, m.conversionW + m.wireW);
          near(m.stages.reduce((a, s) => a + s.lossW, 0), m.conversionW);
          near(m.efficiencyPct, 100 * loadKW / m.sourceKW);
          near(m.stages[0].inA, m.lineA);
          near(m.stages.at(-1).outA, loadKW * 1000 / coreV);
          for (const [i, s] of m.stages.entries()) {
            near(s.inA * s.vin, s.pinKW * 1000);
            near(s.outA * s.vout, s.poutKW * 1000);
            near(s.poutKW, s.pinKW * s.etaPct / 100);
            if (i > 0) {
              near(m.stages[i-1].poutKW, s.pinKW);
              near(m.stages[i-1].outA, s.inA);
            }
          }
          n++;
        }
      }
    }
  }
}

const h = hold({ powerKW: 1, timeMs: 10, startV: 12, endV: 8, etaPct: 100, deratePct: 0 });
near(h.loadJ, 10);
near(h.effectiveF, 0.25);
near(h.nominalUF, 250000);
near(h.startA, 1000/12);
near(h.endA, 125);
let j = 0;
for (const timeMs of [0.1, 1, 10, 100]) {
  for (const etaPct of [80, 95, 100]) {
    for (const deratePct of [0, 10, 50]) {
      for (const [startV,endV] of [[12,10],[48,42],[400,320],[800,600]]) {
        const c = hold({ timeMs, etaPct, deratePct, startV, endV });
        near(c.storedJ, c.nominalF * (1 - deratePct/100) * (startV**2 - endV**2) / 2);
        near(c.storedJ * etaPct/100, c.loadJ);
        near(c.loadJ, timeMs * holdDefaults.powerKW);
        near(c.endA * endV, c.startA * startV);
        near(c.endA * endV * timeMs / 1000, c.storedJ);
        assert.ok(c.endA > c.startA);
        j++;
      }
    }
  }
}

for (const bad of [null, [], 'high', { path: '__proto__' }, { coreV: 12 }, { coreV: 0 },
  { loadKW: Infinity }, { loadKW: -1 }, { loadKW: 0 }, { loadKW: '1' }, { hvPct: -1 },
  { vrPct: 101 }, { ibcPct: 0 }, { path: 'direct', directPct: NaN }, { loopMOhm: -1 },
  { loopMOhm: NaN }, { path: 'bypass', bypassPct: 0 }, { loadKW: Number.MAX_VALUE }]) assert.throws(() => solve(bad), RangeError);
for (const bad of [null, [], { timeMs: 0 }, { etaPct: 0 }, { etaPct: 100.01 }, { deratePct: 100 },
  { deratePct: -1 }, { startV: 42 }, { startV: 40 }, { endV: 0 }, { powerKW: 0 },
  { powerKW: Number.MAX_VALUE }, { powerKW: NaN }]) assert.throws(() => hold(bad), RangeError);
const rack = capacity();
near(rack.usableKW, 2.7);
near(rack.normalPct, 100 * 10 / 13.5);
near(rack.contingencyPct, 100 * 10 / 10.8);
near(rack.marginKW, 0.8);
assert.equal(rack.required, 4);
assert.equal(rack.installed, 5);
const fractional = capacity({ demandKW: 2.1, moduleKW: 0.7, deratePct: 0 });
assert.equal(fractional.required, 3);
assert.equal(fractional.marginKW, 0);
assert.equal(capacity({demandKW: 2.100000001, moduleKW: 0.7, deratePct: 0}).required, 4);
let k = 0;
for (const spares of [0,1,2]) {
  for (const demandKW of [0.01, 2.5, 8.1, 30, 120, 1000]) {
    for (const moduleKW of [1, 2.5, 3, 10]) {
      for (const deratePct of [0, 10, 20, 50]) {
        const r = capacity({ demandKW, moduleKW, deratePct, spares });
        near(r.installed - spares, r.required);
        assert.ok(r.marginKW >= 0 && r.marginKW < r.usableKW);
        assert.ok(r.normalPct <= r.contingencyPct && r.contingencyPct <= 100);
        near(r.normalPct * r.usableKW * r.installed / 100, demandKW);
        near(r.contingencyPct * r.usableKW * r.required / 100, demandKW);
        near(r.marginKW + demandKW, r.required * r.usableKW);
        k++;
      }
    }
  }
}
for (const bad of [null, [], { demandKW:0 }, { demandKW: NaN }, { moduleKW:0 }, { moduleKW:-5 },
  { moduleKW: Infinity }, { demandKW:Number.MAX_VALUE }, { spares:-1 }, { spares:3 },
  { spares:1.5 }, { spares:'1' }, { deratePct:-1 }, { deratePct:100 }, { deratePct:NaN }]) {
  assert.throws(() => capacity(bad), RangeError);
}
console.log('PASS: AIDC model, ' + n + ' power-chain cases, ' + j + ' hold-up cases, ' + k + ' capacity cases, UMD parity and input errors');
assert.equal(defaults.railV,48);
assert.deepEqual(require(model).railOptions,[48,50,51,54]);
assert.ok(Object.isFrozen(require(model).railOptions));
for (const railV of [48,50,51,54]) for(const path of ['high','direct','dc','bypass']){
 const a=solve({railV,path});
 const outputV=path==='bypass'?12:railV;
 assert.equal(a.stages[0].vout,outputV);
 assert.equal(a.stages[1].vin,outputV);
 near(a.stages[0].outA,1000*a.stages[0].poutKW/outputV);
 if(path==='bypass')assert.deepEqual(a,solve({path}));
 near(a.stages[0].outA, a.stages[1].inA);
 near(a.sourceKW*1000,a.loadKW*1000+a.lossW);
}
near(solve({railV:50}).stages[0].outA,10000/(.96*.90*50));
for(const railV of [0,12,49,50.5,'50',800])assert.throws(()=>solve({railV}),RangeError);
console.log('PASS: 48 / 50 / 51 / 54 V rail continuity, independent 12 V bypass, power balance and invalid rail rejection');
