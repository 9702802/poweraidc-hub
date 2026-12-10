/**
 * Efficiency / loss. Powers in W, efficiency as a fraction in (0, 1].
 *   Pin = Pout / η,  Ploss = Pin − Pout = Pout·(1/η − 1)
 */

export function lossFromEfficiency(i: { pout: number; efficiency: number }): { pin: number; ploss: number } {
  const { pout, efficiency } = i;
  if (!Number.isFinite(pout) || pout < 0) {
    throw new RangeError('pout must be a finite number >= 0');
  }
  if (!Number.isFinite(efficiency) || efficiency <= 0 || efficiency > 1) {
    throw new RangeError('efficiency must be a finite fraction in (0, 1]');
  }
  if (pout === 0) {
    return { pin: 0, ploss: 0 };
  }
  const pin = pout / efficiency;
  const ploss = pin - pout;
  return { pin, ploss };
}

export function efficiencyFromPowers(i: { pin: number; pout: number }): { efficiency: number; ploss: number } {
  const { pin, pout } = i;
  if (!Number.isFinite(pin) || pin <= 0) {
    throw new RangeError('pin must be a finite number > 0');
  }
  if (!Number.isFinite(pout) || pout < 0) {
    throw new RangeError('pout must be a finite number >= 0');
  }
  if (pout > pin) {
    throw new RangeError('pout cannot exceed pin');
  }
  const efficiency = pout / pin;
  const ploss = pin - pout;
  return { efficiency, ploss };
}
