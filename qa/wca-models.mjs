// node qa/wca-models.mjs. Exercise the exact unbundled kernels used by /wca/.
import assert from 'node:assert/strict';
import '../public/pelab-v2/model.js';
import '../src/wca/model.js';
import '../src/wca/spec.js';
import '../src/wca/scan.js';
import '../src/wca/text.js';
import '../src/wca/notes.js';
import '../src/wca/render.js';
const { PEWCA: A, Lab47, PE46 } = globalThis;
const eq = (a, b, tol = 1e-8) =>
  assert.ok(
    Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)),
    a + ' ≠ ' + b
  );
const t = (_, en) => en;
let state = 314159;
const rnd = () => (state = (1664525 * state + 1013904223) >>> 0) / 4294967296;
const range = (a, b) => a + rnd() * (b - a);
const nom = (k) => A.nominal(A.defaults(k));

for (const kind of ['buck', 'boost', 'inv', 'flyback']) {
  const modes = new Set();
  for (let i = 0; i < 750; i++) {
    const vin = range(9, 60),
      vo = kind === 'boost' ? vin * range(1.05, 6) : kind === 'buck' ? vin * range(0.03, 0.95) : range(3, 60);
    const p = {
      ...nom(kind),
      vin,
      vo,
      l: range(5, 105),
      fs: range(60, 600),
      np: Math.round(range(6, 20)),
      ns: 6,
    };
    const b = A.dc(kind, p).boundary;
    p.io = b * (i % 3 === 0 ? 1 : i % 3 === 1 ? range(0.01, 0.96) : range(1.1, 8));
    const op = A.dc(kind, p),
      base = PE46.solve({
        type: kind === 'inv' ? 'inverting' : kind,
        vin,
        d: op.duty / 100,
        r: vo / p.io,
        n: p.ns / p.np,
        l: p.l * 1e-6,
        fs: p.fs * 1e3,
      });
    modes.add(op.mode);
    assert.equal(op.mode, base.mode);
    eq(op.pk, base.peak);
    eq(op.valley, base.min);
    eq(op.ripple, base.delta);
    eq(op.off, base.off * 100);
    eq(op.idle, base.idle * 100);
    eq(op.io ?? p.io, base.io);
    eq(Math.abs(base.vo), vo);
    eq(op.duty + op.idle + op.off, 100);
    eq(op.inAvg * vin, p.io * p.vo);
    if (kind === 'flyback') {
      eq(op.dB, (((vin * op.duty) / 100) * 1e6) / (p.np * p.ae * p.fs));
      eq(op.recPk, (op.pk * p.np) / p.ns);
      eq(op.demag, (op.off * 10) / p.fs);
    }
    if (kind === 'buck' && op.mode !== 'DCM') eq(op.vCap, (op.ripple * 1e6) / (8 * p.fs * p.c));
  }
  assert.equal(modes.size, 3);
  console.log('PASS', kind, 750, 'CCM/BCM/DCM target-output solutions vs PE46.solve');
}
const buck = A.scan(A.defaults('buck')).groups.main.stats;
eq(buck.boundary.max, 0.4774305555555556);
eq(buck.ripple.max, 0.9548611111111112);
eq(buck.pk.max, 3.47743055555);
eq(buck.critL.max / 0.8, 11.93576388888889);
const post = { ...nom('buck'), io: 0.4 };
eq(A.dc('buck', post).valley, 0.108333333333);
const d = A.dc('buck', { ...post, io: 0.2 });
eq(d.ccm, -0.0916666666667);
eq(d.valley, 0);
assert.equal(d.mode, 'DCM');
const boost = A.defaults('boost');
boost.ranges.vin = [3, 10, 22];
boost.grid = 'fast';
const bo = A.scan(boost).groups.main.stats;
eq(bo.ripple.hi.p.vin, 12);
eq(bo.boundary.hi.p.vin, 16);
console.log('PASS Threads example, DC bounds, boost interior ripple and critical load');

let verified = 0;
for (let j = 0; j < 650; j++) {
  const p = {
    ...nom('llc'),
    bridge: j % 2 ? 'fb' : 'hb',
    n: j % 2 ? 8 : 4,
    vin: range(340, 440),
    power: range(800, 3200),
    lr: range(16, 24),
    lm: range(80, 120),
    cr: range(45, 55),
    fmin: range(65, 120),
    fmax: range(165, 330),
  };
  const tank = A.tank(p),
    op = A.llc(p);
  eq(tank.phase(tank.fz), 0, 1e-6);
  eq(tank.gain(tank.fr), 1);
  assert(tank.fp <= tank.fz + 1e-7);
  if (op.mode !== 'IND') {
    assert(!('ir' in op));
    assert(!('f' in op));
    continue;
  }
  assert(op.f >= p.fmin && op.f <= p.fmax && op.phi > 0 && op.err < 1e-8);
  const lab = Lab47.llc.solve({ ...p, vin: p.vin * tank.b, fs: op.f, q: op.Q, n: 1 / p.n }, t);
  const metrics = Object.fromEntries(lab.metrics.map(([k, v]) => [k, v]));
  eq(metrics['M · FHA'], op.need);
  eq(metrics['∠Zin'], op.phi);
  eq(metrics.Vo, p.vo);
  eq(metrics['Ir RMS'], op.ir);
  eq(Math.hypot(lab.sample(0).vca, lab.sample(0.25).vca) + (p.bridge === 'hb' ? p.vin / 2 : 0), op.crPk);
  verified++;
}
assert(verified > 400);
console.log('PASS 650 LLC cases,', verified, 'regulated roots vs Lab47 phasors. HB bias included.');
const tank = A.tank(nom('llc'));
assert.equal(A.llc({ ...nom('llc'), fmin: 10, fmax: tank.fz * 0.99 }).mode, 'NO_BAND');
const atLimit = { ...nom('llc'), fmin: tank.fz * 0.8, vin: (8 * 48) / tank.gain(tank.fz) };
assert.equal(A.llc(atLimit).mode, 'EDGE');

for (let j = 0; j < 350; j++) {
  const p = {
    ...nom('pfc'),
    ac: range(90, 250),
    bus: 400,
    l: range(90, 500),
    fs: range(60, 200),
    power: range(40, 3200),
    pfcType: j % 2 ? 'bridge' : 'tt',
    eta: 100,
  };
  const angle = range(0.5, 179.5);
  const pt = A.linePoint(p, { a: 0, pin: p.power, v2: 400 ** 2 }, (angle * Math.PI) / 180);
  const lab = Lab47.pfc.solve(
    {
      angle,
      power: p.power,
      vac: p.ac,
      bus: p.bus,
      l: p.l,
      fs: p.fs,
      hz: 50,
      control: 'fixed',
      domain: 'hf',
      stage: j % 2 ? 'bridge' : 'totem',
    },
    t
  );
  const data = lab.sample(0.24);
  eq(pt.pk, data.imax);
  eq(pt.bottom, data.imin);
  eq(pt.i, data.iref);
  eq(pt.d * 100, data.duty);
  const o = A.pfc(p, 1);
  if (o.mode === 'NO_BOOST') continue;
  eq(o.rms ** 2, o.swRms ** 2 + o.otherRms ** 2);
  if (p.pfcType === 'tt') eq(o.swRms, o.otherRms);
  eq(((o.high ** 2 - o.low ** 2) * p.cb * 1e-6) / 2, p.power / (2 * Math.PI * p.line));
}
const ac = nom('pfc');
assert.equal(A.pfc({ ...ac, ac: 295 }).mode, 'NO_BOOST');
assert.equal(A.pfc({ ...ac, cb: 1 }).mode, 'DEPLETED');
eq(A.pfc({ ...ac, cut: 450 }).hold, 0);
// Positive bus target above line crest but inadequate at an interior phase.
const gap = { ...ac, ac: 282.8, bus: 400, cb: 250 };
assert(gap.bus > Math.SQRT2 * gap.ac);
assert.equal(A.pfc(gap).mode, 'NO_BOOST');
console.log('PASS 350 PFC phase cases vs Lab47, bridge / TT, true boost validity, energy, invalid bus');

for (const k of Object.keys(A.config)) {
  const s = A.defaults(k);
  assert.deepEqual(A.unpack(A.pack(s)), s);
  const standard = A.scan(s),
    detail = A.scan({ ...s, grid: 'fine' });
  assert(detail.total >= standard.total);
  for (const [id, g] of Object.entries(standard.groups)) {
    assert(g.count > 0);
    for (const [key, v] of Object.entries(g.stats)) {
      assert(v.min <= v.max && v.count <= g.count);
      for (const [w, x] of [
        [v.lo, v.min],
        [v.hi, v.max],
      ]) {
        assert(Number.isFinite(x));
        if (key === 'linkedHold') {
          eq(
            x,
            Math.max(
              0,
              (0.0005 * w.source.p.cb * (w.p.vin ** 2 - Math.max(w.p.cut, w.r.vFloor) ** 2)) / w.source.r.pow
            )
          );
        } else eq(A.solve(g.kind, w.p, standard.step)[key], x);
        if (w.source) {
          const b = A.bus(w.source.p);
          assert.equal(w.source.p.power, w.p.power);
          const a = w.source.phase;
          eq(w.p.vin, a === null ? w.p.cut : Math.sqrt(b.v2 - b.a * Math.sin((a * Math.PI) / 90)));
        }
      }
    }
  }
  const csv = A.exportCSV(s, standard);
  assert(
    csv.includes('PE.LAB WCA') &&
      !csv.includes('NaN') &&
      !csv.includes('undefined') &&
      !csv.includes('Infinity')
  );
  assert.throws(() => A.unpack(A.pack(s).replace('"grid"', '"unexpected"')));
  const bad = structuredClone(s);
  bad.ranges[Object.keys(bad.ranges)[0]] = [3, 2, 1];
  assert.throws(() => A.scan(bad));
}
const all = A.defaults('chain');
all.ranges.cb = [1, 1, 1];
const z = A.scan(all);
assert(z.groups.tank.count === 0 && z.groups.outage.count === 0 && A.summary(all, z)[0] === 2);
for (const a of [{}, null, 0, '', [], { kind: '__proto__' }, { kind: 'constructor' }]) assert(A.checked(a));
const malformed = A.defaults('llc');
malformed.fixed.fmin = malformed.fixed.fmax;
assert.throws(() => A.scan(malformed));
assert.throws(() => A.unpack('{"format":"PE.LAB-WCA/1","design":{"kind":"__proto__"}}'));
assert.throws(() => A.unpack('x'.repeat(13000)));
console.log(
  'PASS all default witnesses replay, 7 round trips, cascade load correlation, malformed inputs and exclusions'
);

// Adjustable output: the boundary load peaks inside the Vo range, at D0 = 0.5.
// Compare every grid with a dense Vo sweep at the corners of the other ranges.
for (const [k, vin, vo] of [
  ['boost', [9, 10, 11], [12, 13, 48]],
  ['inv', [10, 11, 12], [3, 5, 40]],
  ['flyback', [90, 100, 110], [3, 5, 48]],
  ['buck', [20, 24, 30], [3, 5, 18]],
])
  for (const grid of ['fast', 'std', 'fine']) {
    const s = A.defaults(k);
    Object.assign(s, { grid });
    Object.assign(s.ranges, { vin, vo });
    const st = A.scan(s).groups.main.stats;
    const worst = { ...A.nominal(s), io: s.ranges.io[0], l: s.ranges.l[0], fs: s.ranges.fs[0] };
    let peak = 0;
    for (const v of vin)
      for (let i = 0; i <= 4000; i++)
        peak = Math.max(peak, A.dc(k, { ...worst, vin: v, vo: vo[0] + ((vo[2] - vo[0]) * i) / 4000 }).boundary);
    assert(st.boundary.max >= peak * (1 - 1e-12) && st.boundary.max <= peak * (1 + 1e-6), k + ' ' + grid);
    eq(st.ccm.min, worst.io - st.boundary.max);
  }
// Endpoints and nominal all CCM, interior DCM. This used to be reported as full CCM.
const adj = A.defaults('boost');
Object.assign(adj.ranges, { vin: [11, 11, 11], vo: [12, 13, 48], io: [0.27, 1, 2] });
assert(A.scan(adj).groups.main.stats.ccm.min < 0 && A.scan(adj).groups.main.modes.DCM > 0);
console.log('PASS adjustable-output critical load vs dense Vo sweep, 4 topologies x 3 grids');
