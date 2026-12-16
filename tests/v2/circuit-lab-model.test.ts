import { describe, it, expect, beforeAll } from 'vitest';

// The Circuit Lab model ships as a plain browser script (public/v2/pelab-model.js)
// and registers itself on globalThis when there is no window.
type Point = { vo: number; io: number; po: number; avg: number; peak: number; min: number; delta: number; ccm: boolean; T: number; sample: (p: number) => { il: number; vsw: number; pwm: number; state: string } };
let solve: (a: { type: string; vin: number; d: number; fs: number; l: number; r: number }) => Point;

beforeAll(async () => {
  // @ts-expect-error plain JS file without types
  await import('../../public/v2/pelab-model.js');
  solve = (globalThis as any).PELabModel.solve;
});

describe('Circuit Lab ideal model', () => {
  it('buck CCM: Vout = D·Vin and ripple = (Vin−Vout)·D/(L·fs)', () => {
    const p = solve({ type: 'buck', vin: 48, d: 0.25, fs: 200e3, l: 30e-6, r: 6 });
    expect(p.ccm).toBe(true);
    expect(p.vo).toBeCloseTo(12, 9);
    expect(p.delta).toBeCloseTo((48 - 12) * 0.25 / (30e-6 * 200e3), 9);
    expect(p.avg).toBeCloseTo(2, 9);
    expect(p.peak).toBeCloseTo(2 + p.delta / 2, 9);
  });

  it('boost CCM: Vout = Vin/(1−D) and power balance holds', () => {
    const p = solve({ type: 'boost', vin: 12, d: 0.5, fs: 100e3, l: 50e-6, r: 20 });
    expect(p.ccm).toBe(true);
    expect(p.vo).toBeCloseTo(24, 9);
    expect(p.avg * 12).toBeCloseTo(p.po, 9);
  });

  it('buck DCM: inductor current returns to zero and output is above D·Vin', () => {
    const p = solve({ type: 'buck', vin: 48, d: 0.1, fs: 50e3, l: 5e-6, r: 100 });
    expect(p.ccm).toBe(false);
    expect(p.vo).toBeGreaterThan(0.1 * 48);
    expect(p.vo).toBeLessThan(48);
    expect(p.sample(0.99).state).toBe('IDLE');
    expect(p.sample(0.99).il).toBe(0);
    // average inductor current equals load current in a buck
    expect(p.avg).toBeCloseTo(p.io, 9);
  });

  it('boost DCM: input power equals output power', () => {
    const p = solve({ type: 'boost', vin: 12, d: 0.1, fs: 50e3, l: 5e-6, r: 100 });
    expect(p.ccm).toBe(false);
    expect(p.avg * 12).toBeCloseTo(p.po, 6);
  });

  it('rejects invalid operating points', () => {
    expect(() => solve({ type: 'buck', vin: 48, d: 1, fs: 1e5, l: 1e-5, r: 5 })).toThrow();
    expect(() => solve({ type: 'flyback', vin: 48, d: 0.5, fs: 1e5, l: 1e-5, r: 5 })).toThrow();
  });
});

describe('Circuit Lab default point', () => {
  it('48 V, 25 %, 200 kHz, 10 µH, 6 Ω opens in DCM (ripple 4.5 A > 2 × 2 A load)', () => {
    const p = solve({ type: 'buck', vin: 48, d: 0.25, fs: 200e3, l: 10e-6, r: 6 });
    expect(p.ccm).toBe(false);
    expect(p.avg).toBeCloseTo(p.io, 9);
  });
});
