// Independent reference cases, fixed bus for TI SLYY131 p.4. The UI normally
// uses a finite bus capacitor. Only the injected lab fixture freezes the bus.
import assert from 'node:assert/strict';
import '../src/wca/model.js';
import '../src/wca/spec.js';
import '../src/wca/scan.js';
const A = globalThis.PEWCA;
const close = (v, ref, tol) => assert.ok(Math.abs(v - ref) < tol, v + ' vs ' + ref);
const p = { ac: 230, l: 400, fs: 100, pfcType: 'bridge' };
const bus = { v2: 400 ** 2, a: 0, pin: 1000 };
const peakLine = p.ac * Math.SQRT2;
const deg = (Math.asin(200 / peakLine) * 180) / Math.PI;
const ripple = (v) => (v * (1 - v / 400)) / (400e-6 * 100e3);
const crest = A.linePoint(p, bus, Math.PI / 2);
close(deg, 37.9429, 0.0001);
close(crest.r, 1.51923, 0.00001);
for (const phase of [deg, 180 - deg]) {
  const z = A.linePoint(p, bus, (phase * Math.PI) / 180);
  close(z.v, 200, 1e-9);
  close(z.r, 2.5, 1e-11);
  assert(!z.light);
}
console.log('CCM PFC · fixed 400 V, 230 Vrms, 400 µH, 100 kHz, 1 kW, PF = η = 1');
console.log('Analytic peak ripple 2.5 A at', deg, 180 - deg, 'deg. At 90 deg:', crest.r, 'A.');
for (const step of Object.values(A.steps)) {
  const z = A.scanHalf(p, bus, step);
  const err = Math.abs(z.ripple - 2.5);
  const angleErr = Math.min(Math.abs(z.rippleDeg - deg), Math.abs(180 - z.rippleDeg - deg));
  console.log({
    step,
    ripple: z.ripple,
    ripplePhase: z.rippleDeg,
    absoluteErrorA: err,
    relativeErrorPct: (100 * err) / 2.5,
    angleErr,
    peakCurrent: z.pk,
    peakPhase: z.pkDeg,
  });
  close(z.ripple, ripple(peakLine * Math.sin((Math.PI * z.rippleDeg) / 180)), 1e-12);
  assert(err < 5e-6 && angleErr < 0.058);
  close(z.pkDeg, 90, 1e-12);
  close(z.pk, (Math.SQRT2 * 1000) / 230 + ripple(peakLine) / 2, 1e-10);
  assert.equal(z.mode, 'CCM');
}
// A separate maximum whose angle is NOT common to the coarse and refined grids.
const off = A.scanHalf({ ...p, ac: 225 }, bus, 0.25);
assert(Math.abs(off.ripple - 2.5) < Math.abs(A.scanHalf({ ...p, ac: 225 }, bus, 2).ripple - 2.5));
const fr = 1 / (2 * Math.PI * Math.sqrt(20e-6 * 100e-9)) / 1000;
console.log('LLC series resonance', fr, 'kHz');
close(fr, 112.53954, 1e-5);
for (const rac of [10, 100]) {
  const p = {
    lr: 20,
    lm: 100,
    cr: 100,
    n: 4,
    vo: 50,
    vin: 400,
    bridge: 'hb',
    fmin: 90,
    fmax: 180,
    power: (8 * 200 ** 2) / (Math.PI ** 2 * rac),
  };
  const t = A.tank(p),
    v = A.llc(p);
  close(t.rac, rac, 1e-10);
  close(t.gain(fr), 1, 1e-12);
  close(v.f, fr, 1e-8);
  assert.equal(v.mode, 'IND');
  assert.notEqual(t.gain(fr), p.vo / p.vin);
  console.log('Rac', t.rac, 'ohm: FHA tank gain', t.gain(fr), 'Vo/Vin', p.vo / p.vin, 'ZVS unassessed.');
  for (const [vin, mode] of [
    [100, 'LOW_GAIN'],
    [800, 'HIGH_GAIN'],
  ]) {
    const z = A.llc({ ...p, vin, fmin: 110, fmax: 115 });
    assert.equal(z.mode, mode);
    assert(z.margin < 0);
    for (const key of ['f', 'phi', 'ir', 'crPk']) assert(!(key in z));
    console.log('110–115 kHz | required', z.need, 'achievable', z.gMin, z.gMax, z.mode, 'no operating point');
  }
}
console.log('All analytic reference checks passed.');
