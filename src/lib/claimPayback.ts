import type { Translate } from './i18n'
import { formatMoney, formatNumber } from './solarAnalysis'
import { quoteNumber } from './quoteForm'

// A whole printed unit has half a unit of rounding uncertainty, two decimals have 0.005.
export function halfUnit(text: string) {
  const decimals = text.trim().split('.')[1]?.length ?? 0
  return 0.5 * 10 ** -decimals
}

export function withinRounding(actual: number, expected: number, tolerance: number) {
  const floatError = Number.EPSILON * Math.max(1, Math.abs(actual), Math.abs(expected)) * 4
  return Math.abs(actual - expected) <= tolerance + floatError
}

export function paybackEvidence(check: NonNullable<ReturnType<typeof checkClaimPayback>>, t: Translate) {
  const rebate = check.rebate > 0 ? t('{price} less the stated rebate of {rebate} gives {net}.', {
    price: formatMoney(check.price), rebate: formatMoney(check.rebate), net: formatMoney(check.net),
  }) + ' ' : ''
  if (check.years === null) return rebate + t('A zero savings claim gives no finite simple payback.')
  const equation = check.fromMonthly ? '{price} ÷ ({monthly} × 12) = {years} years.' : '{price} ÷ {annual} per year = {years} years.'
  return rebate + t(equation, { price: formatMoney(check.net), monthly: formatMoney(check.saving),
    annual: formatMoney(check.annual), years: formatNumber(check.years) })
}

export interface ClaimAmounts {
  totalRm: string
  monthlySavingsRm: string
  annualSavingsRm?: string
  paybackYears: string
  claimRebateRm?: string
}

/** Only deduct a rebate explicitly supplied for this claim. Never infer a scheme entitlement. */
export function checkClaimPayback(input: ClaimAmounts) {
  const price = quoteNumber(input.totalRm)
  const claimed = quoteNumber(input.paybackYears)
  const rebateText = input.claimRebateRm?.trim() ?? ''
  const rebate = rebateText ? quoteNumber(rebateText) : 0
  const statedAnnual = input.annualSavingsRm?.trim() ?? ''
  const savingsText = statedAnnual || input.monthlySavingsRm
  const saving = quoteNumber(savingsText)
  if (price === null || price <= 0 || claimed === null || claimed <= 0 || saving === null
      || rebate === null || rebate > price) return null

  const periods = statedAnnual ? 1 : 12
  const annual = saving * periods
  if (!Number.isFinite(annual) || !Number.isFinite(annual * claimed)) return null
  const net = price - rebate
  const years = annual > 0 ? net / annual : null
  if (years !== null && !Number.isFinite(years)) return null
  const savingsTolerance = halfUnit(savingsText) * periods
  const yearsTolerance = halfUnit(input.paybackYears)
  const tolerance = halfUnit(input.totalRm) + (rebateText ? halfUnit(rebateText) : 0)
    + claimed * savingsTolerance + annual * yearsTolerance + savingsTolerance * yearsTolerance
  return { price, rebate, net, saving, annual, claimed, years, fromMonthly: !statedAnnual,
    consistent: years !== null && withinRounding(net, annual * claimed, tolerance) }
}
