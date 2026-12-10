/**
 * STUB — to be implemented by the site builder. The tests in tests/calc/ are the spec.
 *
 * Efficiency / loss. Powers in W, efficiency as a fraction in (0, 1].
 *   Pin = Pout / η,  Ploss = Pin − Pout = Pout·(1/η − 1)
 */

export function lossFromEfficiency(i: { pout: number; efficiency: number }): { pin: number; ploss: number } {
  throw new Error('NOT_IMPLEMENTED: lossFromEfficiency');
}

export function efficiencyFromPowers(i: { pin: number; pout: number }): { efficiency: number; ploss: number } {
  throw new Error('NOT_IMPLEMENTED: efficiencyFromPowers');
}
