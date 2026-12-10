// ACCEPTANCE SPEC — protected by CODEOWNERS. Implementations must satisfy these tests unchanged.
import { describe, expect, it } from 'vitest';
import {
  IPC2221_K, IPC2221_LIMITS, traceCurrent, traceTemperatureRise, traceWidth,
} from '../../src/lib/calc/ipc2221';
import { MIL_PER_OZ, mmToMil, ozToMil } from '../../src/lib/units';

const oz1 = 1.378; // mil

describe('IPC-2221 constants', () => {
  it('k = 0.048 external, 0.024 internal; limits 35 A, 10–100 °C', () => {
    expect(IPC2221_K.external).toBe(0.048);
    expect(IPC2221_K.internal).toBe(0.024);
    expect(IPC2221_LIMITS).toEqual({ maxCurrent: 35, minDeltaT: 10, maxDeltaT: 100 });
    expect(MIL_PER_OZ).toBe(1.378);
  });
});

describe('IPC-2221 forward: width → current  (I = k·ΔT^0.44·A^0.725)', () => {
  it('100 mil, 1 oz, ΔT=10 °C, external ≈ 4.701 A', () => {
    const r = traceCurrent({ widthMil: 100, thicknessMil: oz1, deltaT: 10, layer: 'external' });
    expect(r.areaMil2).toBeCloseTo(137.8, 6);
    expect(r.current).toBeCloseTo(4.701, 3);
    expect(r.warnings).toEqual([]);
  });

  it('internal layer carries exactly half of external for the same geometry', () => {
    const g = { widthMil: 100, thicknessMil: oz1, deltaT: 10 };
    const ext = traceCurrent({ ...g, layer: 'external' }).current;
    const int = traceCurrent({ ...g, layer: 'internal' }).current;
    expect(int).toBeCloseTo(ext / 2, 9);
    expect(int).toBeCloseTo(2.351, 3);
  });

  it('ΔT=20 °C raises capacity by 2^0.44', () => {
    const r = traceCurrent({ widthMil: 100, thicknessMil: oz1, deltaT: 20, layer: 'external' });
    expect(r.current).toBeCloseTo(6.377, 3);
  });
});

describe('IPC-2221 reverse: current → width, current → ΔT', () => {
  it('1 A, 1 oz, ΔT=10 °C external → ≈11.83 mil (16.30 mil²)', () => {
    const r = traceWidth({ current: 1, thicknessMil: oz1, deltaT: 10, layer: 'external' });
    expect(r.areaMil2).toBeCloseTo(16.296, 3);
    expect(r.widthMil).toBeCloseTo(11.826, 3);
  });

  it('1 A, 1 oz, ΔT=10 °C internal → ≈30.76 mil', () => {
    expect(traceWidth({ current: 1, thicknessMil: oz1, deltaT: 10, layer: 'internal' }).widthMil).toBeCloseTo(30.764, 3);
  });

  it.each(['external', 'internal'] as const)('round-trips width ⇄ current ⇄ ΔT (%s)', (layer) => {
    const w = traceWidth({ current: 8, thicknessMil: 2 * oz1, deltaT: 30, layer });
    const i = traceCurrent({ widthMil: w.widthMil, thicknessMil: 2 * oz1, deltaT: 30, layer });
    expect(i.current).toBeCloseTo(8, 9);
    const t = traceTemperatureRise({ current: 8, widthMil: w.widthMil, thicknessMil: 2 * oz1, layer });
    expect(t.deltaT).toBeCloseTo(30, 9);
  });
});

describe('IPC-2221 validity warnings (computed, but flagged)', () => {
  it('warns when current > 35 A', () => {
    const r = traceWidth({ current: 40, thicknessMil: oz1, deltaT: 20, layer: 'external' });
    expect(r.widthMil).toBeGreaterThan(0);
    expect(r.warnings).toContain('CURRENT_OUT_OF_RANGE');
  });
  it('warns when ΔT < 10 °C or > 100 °C', () => {
    expect(traceWidth({ current: 1, thicknessMil: oz1, deltaT: 5, layer: 'external' }).warnings).toContain('DELTA_T_OUT_OF_RANGE');
    expect(traceWidth({ current: 1, thicknessMil: oz1, deltaT: 120, layer: 'external' }).warnings).toContain('DELTA_T_OUT_OF_RANGE');
  });
  it('no warning exactly at 35 A / 10 °C / 100 °C', () => {
    expect(traceWidth({ current: 35, thicknessMil: oz1, deltaT: 10, layer: 'external' }).warnings).toEqual([]);
    expect(traceWidth({ current: 35, thicknessMil: oz1, deltaT: 100, layer: 'external' }).warnings).toEqual([]);
  });
  it('reverse ΔT result outside range is flagged', () => {
    const r = traceTemperatureRise({ current: 0.1, widthMil: 100, thicknessMil: oz1, layer: 'external' });
    expect(r.deltaT).toBeLessThan(10);
    expect(r.warnings).toContain('DELTA_T_OUT_OF_RANGE');
  });
  it.each([
    () => traceWidth({ current: 0, thicknessMil: oz1, deltaT: 10, layer: 'external' }),
    () => traceWidth({ current: 1, thicknessMil: 0, deltaT: 10, layer: 'external' }),
    () => traceCurrent({ widthMil: -1, thicknessMil: oz1, deltaT: 10, layer: 'external' }),
    () => traceCurrent({ widthMil: 10, thicknessMil: oz1, deltaT: Number.NaN, layer: 'external' }),
  ])('rejects non-positive / non-finite inputs (#%#)', (fn) => {
    expect(fn).toThrow(RangeError);
  });
});

describe('IPC-2221 with metric inputs (UI unit switching)', () => {
  it('0.3 mm wide, 35 µm (1 oz) external, ΔT=10 °C ≈ 0.999 A', () => {
    const r = traceCurrent({ widthMil: mmToMil(0.3), thicknessMil: ozToMil(1), deltaT: 10, layer: 'external' });
    expect(r.current).toBeCloseTo(0.999, 3);
  });
});
