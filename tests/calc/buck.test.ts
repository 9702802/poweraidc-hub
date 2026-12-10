// ACCEPTANCE SPEC — protected by CODEOWNERS. Implementations must satisfy these tests unchanged.
import { describe, expect, it } from 'vitest';
import { buckSteadyState } from '../../src/lib/calc/buck';

const base = { vin: 12, vout: 5, fsw: 500e3, inductance: 10e-6, capacitance: 44e-6, iout: 2 };

describe('Buck fixed-frequency steady-state CCM', () => {
  it('reference case 12V→5V, 500kHz, 10µH, 44µF, ESR=0, Iout=2A', () => {
    const r = buckSteadyState({ ...base, esr: 0 });
    expect(r.duty).toBeCloseTo(5 / 12, 6);
    expect(r.deltaIL).toBeCloseTo(0.5833, 4); // A
    expect(r.deltaVoutCap * 1e3).toBeCloseTo(3.314, 3); // mV
    expect(r.deltaVoutEsr).toBe(0);
    expect(r.deltaVout * 1e3).toBeCloseTo(3.314, 3); // mV
    expect(r.ilPeak).toBeCloseTo(2 + 0.5833 / 2, 4);
    expect(r.ilValley).toBeCloseTo(2 - 0.5833 / 2, 4);
    expect(r.mode).toBe('CCM');
    expect(r.warnings).toEqual([]);
  });

  it('ESR omitted is treated as 0', () => {
    expect(buckSteadyState(base).deltaVout).toBeCloseTo(buckSteadyState({ ...base, esr: 0 }).deltaVout, 12);
  });

  it('ESR ≠ 0: ΔVout = ΔIL/(8·f·C) + ΔIL·ESR (worst-case linear sum)', () => {
    const r = buckSteadyState({ ...base, esr: 0.01 }); // 10 mΩ
    expect(r.deltaVoutEsr * 1e3).toBeCloseTo(5.833, 3);
    expect(r.deltaVoutCap * 1e3).toBeCloseTo(3.314, 3);
    expect(r.deltaVout * 1e3).toBeCloseTo(9.148, 3);
    expect(r.deltaIL).toBeCloseTo(0.5833, 4); // ESR does not change inductor ripple
  });

  it('flags DCM when Iout < ΔIL/2 (≈0.2917 A here)', () => {
    const r = buckSteadyState({ ...base, iout: 0.25 });
    expect(r.mode).toBe('DCM');
    expect(r.warnings).toContain('DCM_CCM_FORMULAS_INVALID');
  });

  it('boundary Iout = ΔIL/2 is still CCM (strictly-less rule)', () => {
    const r = buckSteadyState({ ...base, iout: (7 * (5 / 12)) / (10e-6 * 500e3) / 2 });
    expect(r.mode).toBe('CCM');
  });

  it('Iout = 0 is DCM, not an error', () => {
    expect(buckSteadyState({ ...base, iout: 0 }).mode).toBe('DCM');
  });

  it.each([
    ['vout >= vin', { vout: 12 }],
    ['vout > vin', { vout: 15 }],
    ['zero frequency', { fsw: 0 }],
    ['negative inductance', { inductance: -1e-6 }],
    ['zero capacitance', { capacitance: 0 }],
    ['negative esr', { esr: -0.001 }],
    ['negative iout', { iout: -1 }],
    ['NaN vin', { vin: Number.NaN }],
  ])('rejects invalid input: %s', (_label, patch) => {
    expect(() => buckSteadyState({ ...base, ...patch })).toThrow(RangeError);
  });
});
