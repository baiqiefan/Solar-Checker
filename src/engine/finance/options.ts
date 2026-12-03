import type { FinanceOptions } from '../../lib/types.js'

export const DEFAULT_DISCOUNT_PCT = 4

export function finite(name: string, value: number): number {
  if (!Number.isFinite(value)) throw new RangeError(`${name} must be finite`)
  return value
}

export function nonnegative(name: string, value: number): number {
  if (finite(name, value) < 0) throw new RangeError(`${name} must be >= 0`)
  return value
}

export function annualRate(name: string, pct: number): number {
  if (finite(name, pct) <= -100) throw new RangeError(`${name} must exceed -100%`)
  return pct
}

export function financeOptions({
  horizonYears = 25, degradationPctPerYear = 0.5, tariffEscalationPctPerYear = 0,
  discountRatePct = DEFAULT_DISCOUNT_PCT, inverterReplacementYear = 12, inverterReplacementCostRm,
}: FinanceOptions = {}) {
  if (!Number.isInteger(horizonYears) || horizonYears < 1 || horizonYears > 40) {
    throw new RangeError('horizonYears must be an integer from 1 to 40')
  }
  if (!Number.isInteger(inverterReplacementYear) || inverterReplacementYear < 1) {
    throw new RangeError('inverterReplacementYear must be a positive integer')
  }
  if (nonnegative('degradationPctPerYear', degradationPctPerYear) > 100) {
    throw new RangeError('degradationPctPerYear must be <= 100')
  }
  annualRate('tariffEscalationPctPerYear', tariffEscalationPctPerYear)
  annualRate('discountRatePct', discountRatePct)
  if (inverterReplacementCostRm !== undefined) nonnegative('inverterReplacementCostRm', inverterReplacementCostRm)
  return { horizonYears, degradationPctPerYear, tariffEscalationPctPerYear, discountRatePct,
    inverterReplacementYear, inverterReplacementCostRm }
}
