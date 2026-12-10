// ACCEPTANCE SPEC — protected by CODEOWNERS. Implementations must satisfy these tests unchanged.
import { describe, expect, it } from 'vitest';
import { efficiencyFromPowers, lossFromEfficiency } from '../../src/lib/calc/efficiency';
import { fromWatts, toEfficiencyFraction, toWatts } from '../../src/lib/units';

describe('efficiency → loss', () => {
  it('6 kW at 98 % → Ploss ≈ 122.45 W, Pin ≈ 6122.45 W', () => {
    const r = lossFromEfficiency({ pout: 6000, efficiency: 0.98 });
    expect(r.ploss).toBeCloseTo(122.449, 3);
    expect(r.pin).toBeCloseTo(6122.449, 3);
  });

  it('same result through unit switching (6 kW, 98 %)', () => {
    const r = lossFromEfficiency({ pout: toWatts(6, 'kW'), efficiency: toEfficiencyFraction(98, '%') });
    expect(fromWatts(r.ploss, 'kW')).toBeCloseTo(0.12245, 5);
    expect(fromWatts(r.ploss, 'W')).toBeCloseTo(122.449, 3);
  });

  it('zero output → zero input and zero loss (not NaN, not an error)', () => {
    const r = lossFromEfficiency({ pout: 0, efficiency: 0.95 });
    expect(r.pin).toBe(0);
    expect(r.ploss).toBe(0);
  });

  it('η = 100 % → zero loss', () => {
    expect(lossFromEfficiency({ pout: 1000, efficiency: 1 }).ploss).toBe(0);
  });

  it.each([0, -0.5, 1.01, 98, Number.NaN, Number.POSITIVE_INFINITY])(
    'rejects invalid efficiency %s (fraction must be in (0, 1]; 98 means the % unit was not converted)',
    (efficiency) => {
      expect(() => lossFromEfficiency({ pout: 6000, efficiency })).toThrow(RangeError);
    },
  );

  it('rejects negative output power', () => {
    expect(() => lossFromEfficiency({ pout: -1, efficiency: 0.9 })).toThrow(RangeError);
  });
});

describe('powers → efficiency', () => {
  it('Pin 6122.449 W, Pout 6000 W → 98 %', () => {
    const r = efficiencyFromPowers({ pin: 6122.449, pout: 6000 });
    expect(r.efficiency).toBeCloseTo(0.98, 6);
    expect(r.ploss).toBeCloseTo(122.449, 3);
  });
  it('Pout = 0 → η = 0', () => {
    expect(efficiencyFromPowers({ pin: 10, pout: 0 }).efficiency).toBe(0);
  });
  it.each([
    [{ pin: 0, pout: 0 }],
    [{ pin: 100, pout: 120 }],
    [{ pin: -5, pout: 1 }],
  ])('rejects impossible powers %j', (i) => {
    expect(() => efficiencyFromPowers(i)).toThrow(RangeError);
  });
});
