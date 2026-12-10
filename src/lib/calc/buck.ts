/**
 * STUB — to be implemented by the site builder. The tests in tests/calc/ are the spec.
 *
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
  vin: number; vout: number; fsw: number; inductance: number; capacitance: number; iout: number; esr?: number;
}
export type BuckMode = 'CCM' | 'DCM';
export type BuckWarning = 'DCM_CCM_FORMULAS_INVALID';
export interface BuckResult {
  duty: number; deltaIL: number; ilPeak: number; ilValley: number;
  deltaVoutCap: number; deltaVoutEsr: number; deltaVout: number;
  mode: BuckMode; warnings: BuckWarning[];
}


export function buckSteadyState(input: BuckInput): BuckResult {
  throw new Error('NOT_IMPLEMENTED: buckSteadyState');
}
