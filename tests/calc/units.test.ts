// ACCEPTANCE SPEC — protected by CODEOWNERS. Implementations must satisfy these tests unchanged.
import { describe, expect, it } from 'vitest';
import {
  deltaCtoF, deltaFtoC, fromWatts, milToMm, milToOz, milToUm, mmToMil, ozToMil, toEfficiencyFraction, toWatts, umToMil,
} from '../../src/lib/units';

describe('length / copper weight', () => {
  it('1 mil = 0.0254 mm and back', () => {
    expect(milToMm(1)).toBeCloseTo(0.0254, 12);
    expect(mmToMil(0.254)).toBeCloseTo(10, 9);
  });
  it('1 oz/ft² = 1.378 mil ≈ 35.0 µm; 2 oz = 2.756 mil', () => {
    expect(ozToMil(1)).toBe(1.378);
    expect(ozToMil(2)).toBeCloseTo(2.756, 9);
    expect(milToUm(ozToMil(1))).toBeCloseTo(35.0, 1);
    expect(milToOz(2.756)).toBeCloseTo(2, 9);
    expect(umToMil(25.4)).toBeCloseTo(1, 12);
  });
  it.each([0.1, 1, 3.3, 250])('mm ⇄ mil round trip (%s)', (v) => {
    expect(milToMm(mmToMil(v))).toBeCloseTo(v, 12);
  });
});

describe('temperature rise is a DIFFERENCE (no 32° offset)', () => {
  it('ΔT 10 °C = 18 °F; 18 °F = 10 °C', () => {
    expect(deltaCtoF(10)).toBeCloseTo(18, 12);
    expect(deltaFtoC(18)).toBeCloseTo(10, 12);
    expect(deltaCtoF(0)).toBe(0);
  });
});

describe('power / efficiency units', () => {
  it('kW, W, mW, MW', () => {
    expect(toWatts(6, 'kW')).toBe(6000);
    expect(toWatts(500, 'mW')).toBeCloseTo(0.5, 12);
    expect(toWatts(1.2, 'MW')).toBeCloseTo(1.2e6, 6);
    expect(fromWatts(122.449, 'kW')).toBeCloseTo(0.122449, 9);
    expect(fromWatts(toWatts(3.3, 'kW'), 'W')).toBeCloseTo(3300, 9);
  });
  it('efficiency: 98 % ≡ 0.98', () => {
    expect(toEfficiencyFraction(98, '%')).toBeCloseTo(0.98, 12);
    expect(toEfficiencyFraction(0.98, 'fraction')).toBe(0.98);
  });
});
