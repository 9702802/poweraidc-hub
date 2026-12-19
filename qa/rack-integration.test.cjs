'use strict';
// Run with node qa/rack-integration.test.cjs from the release root.
const assert = require('node:assert/strict');
const A = require('../public/pelab-v2/aidc-model.js');
const R = require('../public/pelab-v2/rack-model.js');
const P = require('../public/pelab-v2/pulse-model.js');

function near(actual, expected, label) {
  assert.ok(Number.isFinite(actual) && Number.isFinite(expected)
    && Math.abs(actual - expected) <= 2e-10 * Math.max(1, Math.abs(expected)),
  label + ': ' + actual + ' != ' + expected);
}

// Each consumer has a specific measurement boundary. Distribution loss is
// upstream of the rack. A module's nameplate rating is not the rack demand.
function rack(chain, config = {}) {
  const a = A.solve(chain);
  const {poutKW: demandKW, vout: railV, etaPct, pinKW} = a.stages[0];
  const shared = {...R.defaults.shelf, ...config.shelf, demandKW, etaPct};
  return {
    a,
    s: R.shelf(shared),
    b: R.bbu({...config.bbu, demandKW}),
    h: A.hold({...config.hold, powerKW: demandKW}),
    q: P.solve({...config.pulse, baseKW: demandKW, railV}),
    c: R.cool({...config.cool, heatKW: pinKW}),
    d: R.density({...config.density, powerKW: shared.moduleKW})
  };
}

// Baseline for the shipped 10 kW core case. In isolation the rack modules
// default to a 10 kW rail, which would give different results.
const start = rack();
const baseline = {
  a: {sourceKW: 11.812459084701, lossW: 1812.459084701, efficiencyPct: 84.65637788284},
  s: {inputKW: 11.81027966742, required: 5, installed: 6, shelves: 1, online: 5,
    marginKW: 1.925925925926, lossW: 236.20559334845, canSupply: true},
  b: {byEnergy: 3, byPower: 4, recommended: 5, limiter: 'power', perUnitKWh: 0.342,
    runtimeMin: 10.637568, afterMin: 8.86464, afterMeetsTarget: true},
  h: {loadJ: 115.74074074074, nominalF: 0.564038697567},
  q: {baseA: 241.12654320988, peakA: 361.689814814815, peakKW: 17.36111111111,
    minV: 47.57759452160, droopV: 0.422405478395, minTimeUs: 128, invalid: false, largeSignal: false},
  c: {outletC: 35.171532727924, requiredLpm: 15.25729909189, withinLimit: false, pumpW: 20.83333333333},
  d: {volumeL: 1, kWPerL: 3, wPerIn3: 49.161192, wPerKg: 2000}
};
for (const [group, fields] of Object.entries(baseline)) {
  for (const [key, expected] of Object.entries(fields)) {
    const actual = start[group][key], label = group + '.' + key;
    if (typeof expected === 'number') near(actual, expected, label);
    else assert.equal(actual, expected, label);
  }
}
assert.equal(start.a.path, 'high');
near(start.a.stages[0].poutKW, 11.574074074074, '48 V rail demand');

const configs = [
  {},
  {chain: {loopMOhm: 0, hvPct: 100, ibcPct: 100, directPct: 100, bypassPct: 100, vrPct: 100},
    shelf: {moduleKW: 5, deratePct: 0, spares: 0, failed: 0, slots: 4},
    bbu: {unitKWh: 1, unitKW: 5, minutes: 12, etaPct: 100, usablePct: 100, sohPct: 100, spares: 2},
    hold: {timeMs: 8, etaPct: 100, deratePct: 0},
    cool: {capturePct: 100, flowLpm: 40, inletC: 18, limitC: 33},
    pulse: {stepPct: 0}, density: {heightMM: 50, massKg: 4}},
  {chain: {loopMOhm: 48, hvPct: 96, ibcPct: 93, directPct: 88, bypassPct: 91, vrPct: 86, coreV: 1.1},
    shelf: {moduleKW: 4.5, deratePct: 15, spares: 2, failed: 3, slots: 5},
    bbu: {unitKWh: 0.8, unitKW: 8, minutes: 15, installed: 3, spares: 1, sohPct: 72},
    hold: {timeMs: 20, startV: 52, endV: 38, etaPct: 93, deratePct: 35},
    cool: {capturePct: 68, flowLpm: 18, cpKJ: 3.9, rhoKgL: 1.04, dropKPa: 84},
    pulse: {stepPct: 100, delayUs: 50, rampUs: 70, capMF: 5},
    density: {widthMM: 110, heightMM: 50, depthMM: 440, massKg: 2.5}}
];

const railChoices = [48, 50, 51, 54];
const flags = new Set();
let cases = 0;
for (const config of configs) for (const railV of railChoices) {
  for (const loadKW of [0.5, 5, 10, 15, 40, 120]) {
    const common = {...A.defaults, ...config.chain, railV, loadKW};
    let high;
    for (const path of ['high', 'dc', 'direct', 'bypass']) {
      const {a,s,b,h,q,c,d} = rack({...common, path}, config);
      const {hvPct, bypassPct, ibcPct, vrPct, directPct} = common;
      const rail = path === 'bypass' ? 12 : railV;
      const downstream = path === 'direct' ? directPct / 100
        : (vrPct / 100) * (path === 'bypass' ? 1 : ibcPct / 100);
      const demand = loadKW / downstream;
      const heat = demand * 100 / (path === 'bypass' ? bypassPct : hvPct);
      const first = a.stages[0];
      assert.equal(first.vout, rail);
      assert.equal(a.stages[1].vin, rail);
      near(first.poutKW, demand, 'DC output');
      near(first.pinKW, heat, 'power entering rack');
      near(first.outA, demand * 1000 / rail, 'bus current');
      near(heat + a.wireW / 1000, a.sourceKW, 'external feed loss');
      near(heat, loadKW + a.conversionW / 1000, 'rack power balance');
      near(s.inputKW, heat, 'shelf input');
      near(s.lossW, first.lossW, 'shelf loss');
      near(s.perModuleKW * s.installed, demand, 'shared output');
      near(s.marginKW, s.online * s.usableKW - demand, 'post-fault headroom');
      const cap = A.capacity({...config.shelf, demandKW: demand});
      assert.equal(s.required, cap.required);
      assert.equal(s.installed, cap.installed);
      assert.equal(s.canSupply, s.online >= cap.required);

      const bat = {...R.defaults.bbu, ...config.bbu};
      near(b.neededKWh, demand * bat.minutes / 60, 'BBU energy');
      near(b.runtimeMin, b.availableKW >= demand ? b.availableKWh * 60 / demand : 0, 'battery runtime');
      near(b.afterMin, b.afterKW >= demand ? b.afterKWh * 60 / demand : 0, 'BBU contingency');
      assert.equal(b.afterMeetsTarget, b.afterMin + 1e-9 >= bat.minutes);
      const hold = {...A.holdDefaults, ...config.hold};
      near(h.nominalF * (1 - hold.deratePct / 100) * (hold.startV ** 2 - hold.endV ** 2)
        * hold.etaPct / 200, demand * hold.timeMs, 'hold-up delivered joules');

      const step = {...P.defaults, ...config.pulse};
      near(q.baseA, first.outA, 'pre-pulse output current');
      near(q.peakKW, demand * (1 + step.stepPct / 100), 'nominal pulse power');
      near(q.sample(step.riseUs).loadA * rail, q.peakKW * 1000, 'peak current');
      near(q.sample(q.endUs).voltageV, rail, 'rail recovery');
      near(q.sample(q.minTimeUs).voltageV, q.minV, 'droop cursor');
      assert.equal(q.invalid, q.minV <= 0);

      const cool = {...R.defaults.cool, ...config.cool};
      near(c.liquidKW + c.airKW, heat, 'rack heat excluding feed and pump');
      near((c.outletC - cool.inletC) * c.massKgS * cool.cpKJ, heat * cool.capturePct / 100, 'coolant heat');
      near(c.requiredLpm * cool.rhoKgL / 60 * cool.cpKJ * (cool.limitC - cool.inletC),
        c.liquidKW, 'cooling target');
      const dims = {...R.defaults.density, ...config.density};
      const moduleKW = config.shelf?.moduleKW ?? R.defaults.shelf.moduleKW;
      near(d.kWPerL * d.volumeL, moduleKW, 'module envelope');
      near(d.wPerIn3 * d.volumeIn3, moduleKW * 1000, 'imperial density');
      near(d.wPerKg * dims.massKg, moduleKW * 1000, 'gravimetric density');

      // Changing only upstream DC voltage quadruples line loss at 400 V.
      if (path === 'high') high = a;
      if (path === 'dc') {
        near(a.wireW, 4 * high.wireW, '400/800 V I²R ratio');
        near(a.stages[0].pinKW, high.stages[0].pinKW, 'same rack input');
      }
      flags.add(b.limiter);
      flags.add(q.invalid ? 'invalid' : q.largeSignal ? 'large' : 'linear');
      flags.add(c.withinLimit ? 'cool' : 'hot');
      flags.add(s.canSupply ? 'supplied' : 'shortfall');
      cases++;
    }
  }
}
for (const tag of ['both','power','energy','invalid','large','linear','cool','hot','supplied','shortfall'])
  assert.ok(flags.has(tag), 'Missing test coverage for ' + tag);
console.log('PASS: rack integration, ' + cases + ' cases, 4 paths, 4 rail choices, 6 loads, 3 assumption sets and default outputs');

// Exercise the actual renderer and exported values as well as the model
// contract. Only the DOM sink, formatting and illustrations are stubbed.
const fs = require('node:fs');
const vm = require('node:vm');
const window = {PERack: R, PEPulse: P, PERackArt: () => '', PEPulseScope: () => {}};
for (const file of ['rack-sources', 'rack-ui']) {
  vm.runInNewContext(fs.readFileSync(require.resolve('../public/pelab-v2/' + file + '.js'), 'utf8'),
    {window}, {filename: file + '.js'});
}
const state = {spares: 1};
const field = {addEventListener() {}};
const input = {};
const ui = window.PERackUI({M: A, T: a => a, state, definitions: {}, units: {}, input,
  $: () => field, all: () => [], num: String, compact: String, pct: String});
ui.setup({metric: String, btn: String, info: String});

let renders = 0;
for (const cfg of configs) for (const railV of railChoices) for (const path of ['high', 'dc', 'direct', 'bypass']) {
  const chain = {...A.defaults, ...cfg.chain, path, railV};
  const {a,s,b,h,q,c,d} = rack(chain, cfg);
  const sh = {...R.defaults.shelf, ...cfg.shelf};
  const hold = {...A.holdDefaults, ...cfg.hold};
  const settings = {...input, ...chain, ...cfg.pulse, ...cfg.cool, ...cfg.density, ...cfg.bbu,
    moduleKW: sh.moduleKW, reduction: sh.deratePct, slots: sh.slots, failed: sh.failed,
    reserveCount: cfg.bbu?.spares ?? input.reserveCount, timeMs: hold.timeMs, startV: hold.startV,
    endV: hold.endV, backupPct: hold.etaPct, capReduction: hold.deratePct};
  delete settings.spares;
  Object.assign(state, {spares: sh.spares, railV: chain.railV, path});
  const groups = {shelf: s, bbu: b, hold: h, pulse: q, cool: c, density: d};
  for (const tab of ['overview','shelf','bbu','pulse','cool','density']) {
    state.tab = tab;
    ui.render(a, settings);
    const rows = ui.csv();
    const named = Object.fromEntries(rows.filter(r => r.length === 2));
    near(named.outputRailV, path === 'bypass' ? 12 : railV, 'exported rail');
    const railSetting = rows.find(r => r[0] === 'settings' && r[1] === 'railV');
    if (path === 'bypass') assert.equal(railSetting, undefined);
    else assert.equal(railSetting[2], railV);
    near(named.demandKW, a.stages[0].poutKW, 'exported demand');
    near(named.rackHeatKW, a.stages[0].pinKW, 'exported heat');
    const tabs = tab === 'overview' ? ['shelf','bbu','pulse','cool','density']
      : tab === 'bbu' ? ['bbu','hold'] : [tab];
    for (const group of tabs) {
      const values = Object.fromEntries(rows.filter(r => r[0] === group).map(r => [r[1], r[2]]));
      for (const [k,v] of Object.entries(groups[group])) {
        if (Array.isArray(v) || typeof v === 'function') continue;
        assert.equal(values[k], v ?? '', [path,tab,group,k].join('.'));
      }
    }
    if (tab === 'pulse') assert.equal(rows.filter(r => typeof r[0] === 'number').length,
      q.invalid ? 0 : q.samples.length);
    ui.deactivate();
    renders++;
  }
}
console.log('PASS: ' + renders + ' workbench renders and CSV exports agree with all model outputs');
