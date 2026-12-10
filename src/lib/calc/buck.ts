/**
 * Buck converter, fixed-frequency, ideal steady-state CCM.
 * All inputs/outputs in SI units (V, Hz, H, F, Ω, A).
 *   D        = Vout / Vin
 *   ΔIL      = (Vin − Vout)·D / (L·fsw)
 *   ΔVcap    = ΔIL / (8·fsw·C)
 *   ΔVesr    = ΔIL · ESR
 *   ΔVout    = ΔVcap + ΔVesr   (conservative worst-case linear sum)
 * DCM when Iout < ΔIL/2 (strictly less). At the boundary the result is CCM.
 */
export interface BuckInput {
  vin: number;
  vout: number;
  fsw: number;
  inductance: number;
  capacitance: number;
  iout: number;
  esr?: number;
}
export type BuckMode = 'CCM' | 'DCM';
export type BuckWarning = 'DCM_CCM_FORMULAS_INVALID';
export interface BuckResult {
  duty: number;
  deltaIL: number;
  ilPeak: number;
  ilValley: number;
  deltaVoutCap: number;
  deltaVoutEsr: number;
  deltaVout: number;
  mode: BuckMode;
  warnings: BuckWarning[];
}

function assertPositiveFinite(value: number, name: string): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new RangeError(`${name} must be a finite number > 0`);
  }
}

function assertNonNegativeFinite(value: number, name: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`${name} must be a finite number >= 0`);
  }
}

export function buckSteadyState(input: BuckInput): BuckResult {
  const { vin, vout, fsw, inductance, capacitance, iout, esr = 0 } = input;

  assertPositiveFinite(vin, 'vin');
  assertPositiveFinite(vout, 'vout');
  if (vout >= vin) {
    throw new RangeError('vout must be strictly less than vin for a Buck converter');
  }
  assertPositiveFinite(fsw, 'fsw');
  assertPositiveFinite(inductance, 'inductance');
  assertPositiveFinite(capacitance, 'capacitance');
  assertNonNegativeFinite(iout, 'iout');
  assertNonNegativeFinite(esr, 'esr');

  const duty = vout / vin;
  const deltaIL = ((vin - vout) * duty) / (inductance * fsw);
  const deltaVoutCap = deltaIL / (8 * fsw * capacitance);
  const deltaVoutEsr = deltaIL * esr;
  const deltaVout = deltaVoutCap + deltaVoutEsr;
  const ilPeak = iout + deltaIL / 2;
  const ilValley = iout - deltaIL / 2;

  const mode: BuckMode = iout < deltaIL / 2 ? 'DCM' : 'CCM';
  const warnings: BuckWarning[] = mode === 'DCM' ? ['DCM_CCM_FORMULAS_INVALID'] : [];

  return {
    duty,
    deltaIL,
    ilPeak,
    ilValley,
    deltaVoutCap,
    deltaVoutEsr,
    deltaVout,
    mode,
    warnings,
  };
}
