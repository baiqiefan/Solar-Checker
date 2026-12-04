import type { Flag, Scenario, ScenarioResult, SimInput, SizeSweepPoint } from '../../lib/types.js'
import { atap } from '../atap/constants.js'
import { DAYS_IN_MONTH } from '../calendar.js'
import { financeOptions } from '../finance/options.js'
import { rebateRm } from '../finance/rebate.js'
import { phaseLimitKwac } from '../simulate.js'
import { tariff } from '../tariff/constants.js'

export interface FlagContext {
  input: SimInput
  scenarios: Record<Scenario, ScenarioResult>
  sizeSweep: readonly SizeSweepPoint[]
  bestSizeKwp: number | null
}

const MAX_YIELD_PER_KWP = 1500
const CLAIM_MARGIN = 0.05
const REBATE_MARGIN_RM = 1
const SIZE_MARGIN_KWP = 1
const MONTHS_PER_YEAR = DAYS_IN_MONTH.length
const severityRank = { critical: 0, warning: 1, info: 2 }
const number = new Intl.NumberFormat('en-MY', { maximumFractionDigits: 6 })
const whole = new Intl.NumberFormat('en-MY', { maximumFractionDigits: 0 })
const amount = new Intl.NumberFormat('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const rm = (value: number) => `${value < 0 ? '-' : ''}RM${amount.format(Math.abs(value)).replace(/\.00$/, '')}`
const validClaim = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0

function yieldFlag({ input }: FlagContext): Flag | undefined {
  const annual = input.quoteClaims?.annualYieldKwh
  if (!validClaim(annual) || !(input.systemKwp > 0)) return
  const yieldPerKwp = annual / input.systemKwp
  if (yieldPerKwp <= MAX_YIELD_PER_KWP) return
  return {
    id: 'yield_above_sanity_range', severity: 'warning', title: 'High generation estimate',
    explanation: `The quote gives ${whole.format(annual)} kWh a year from ${input.systemKwp} kWp of panels. That is ${whole.format(yieldPerKwp)} kWh per kWp, above our Klang Valley guide of ${whole.format(MAX_YIELD_PER_KWP)} kWh per kWp.`,
    questionForInstaller: 'What local generation data and roof conditions support this estimate?',
  }
}

function savingsFlag({ input, scenarios: { high, mid } }: FlagContext): Flag | undefined {
  const rate = input.quoteClaims?.exportValueAssumedRmPerKwh
  const creditSen = atap.exportCreditRate.value
  const threshold = tariff.energyChargeThreshold.value
  if (validClaim(rate) && creditSen !== null && rate > creditSen / 100 && threshold !== null &&
      mid.months.length === MONTHS_PER_YEAR &&
      mid.months.every(m => validClaim(m.importedKwh) && m.importedKwh <= threshold)) {
    return {
      id: 'savings_assume_full_offset', severity: 'critical', title: 'High export credit',
      explanation: `The quote values exports at RM${number.format(rate)} per kWh. At your estimated monthly imports, the energy charge used for credits is RM${number.format(creditSen / 100)} per kWh. The efficiency rebate is also taken back on credited kWh, so the real value can be lower.`,
      questionForInstaller: 'How did you work out the value of each exported kWh on my bill?',
    }
  }
  const monthly = input.quoteClaims?.monthlySavingsRm
  if (!validClaim(monthly) || high.year1SavingsRm === null) return
  const annual = monthly * MONTHS_PER_YEAR
  if (annual <= high.year1SavingsRm * (1 + CLAIM_MARGIN)) return
  return {
    id: 'savings_assume_full_offset', severity: 'warning', title: 'High savings estimate',
    explanation: `The quoted ${rm(monthly)} a month adds up to ${rm(annual)} a year. Our optimistic first-year estimate is ${rm(high.year1SavingsRm)}. The quote may assume every exported kWh is worth full price.`,
    questionForInstaller: 'How much of the estimated saving comes from power used at home and how much from exports?',
  }
}

function paybackFlag({ input, scenarios: { high } }: FlagContext): Flag | undefined {
  const years = input.quoteClaims?.paybackYears
  const optimistic = high.simplePaybackYears
  // A null NPV means some year's savings are unknown, so a null payback proves nothing.
  if (!validClaim(years) || high.year1SavingsRm === null || high.npvRm === null) return
  if (optimistic !== null && years >= optimistic * (1 - CLAIM_MARGIN)) return
  const estimate = optimistic === null
    ? `In our optimistic case the system is not paid back within the ${financeOptions(input.finance).horizonYears}-year horizon.`
    : `Our optimistic estimate is ${optimistic.toFixed(1)} years.`
  return {
    id: 'payback_shorter_than_optimistic', severity: 'warning', title: 'Short payback estimate',
    explanation: `The quote gives a payback of ${years.toFixed(1)} years. ${estimate}`,
    questionForInstaller: 'Which yearly savings and costs did you use to work out the payback period?',
  }
}

function sizeFlag({ input, scenarios: { mid }, sizeSweep, bestSizeKwp }: FlagContext): Flag | undefined {
  if (bestSizeKwp === null || input.systemKwp < bestSizeKwp + SIZE_MARGIN_KWP || mid.npvRm === null) return
  const best = sizeSweep.find(point => point.kwp === bestSizeKwp)
  if (best?.npvRm == null || best.npvRm <= mid.npvRm) return
  const comparison = `Using your quote, we estimate a ${best.kwp} kWp system would cost ${rm(best.priceRm)}, giving ${rm(best.npvRm)} after costs.`
  const payback = best.npvRm < 0 ? " At these estimated prices, no tested size pays for itself in today's money." : ''
  return {
    id: 'system_larger_than_optimal', severity: mid.npvRm < 0 ? 'critical' : 'warning',
    title: 'Lower return from the larger system',
    explanation: `For the quoted ${input.systemKwp} kWp system, our middle estimate of savings minus costs in today's money is ${rm(mid.npvRm)}. ${comparison}${payback}`,
    questionForInstaller: best.npvRm < 0 ? 'At what price would my expected savings cover the cost?'
      : `What would you charge for a ${bestSizeKwp} kWp system?`,
  }
}

function rebateFlag({ input }: FlagContext): Flag | undefined {
  const claims = input.quoteClaims
  const deducted = claims?.rebateDeductedFromPrice === true
  const price = rm(input.systemPriceRm)
  const claim = claims?.rebateRm
  const deduction = validClaim(claim) ? `the ${rm(claim)} rebate` : 'the rebate'
  const id = 'rebate_counted_wrongly'
  if (deducted && input.includeRebate) return {
    id, severity: 'critical', title: 'Rebate counted twice',
    explanation: `The quoted ${price} already has ${deduction} deducted. This calculation applies the rebate again and needs the price before the rebate.`,
    questionForInstaller: 'What is the total price before the rebate is deducted?',
  }
  const cap = atap.rebateCap.value
  if (validClaim(claim) && cap !== null) {
    const rated = validClaim(input.inverterKwac) && atap.rebateRate.value !== null
      ? rebateRm(input.inverterKwac) : undefined
    if (claim > cap || (rated !== undefined && claim > rated + REBATE_MARGIN_RM)) return {
      id, severity: 'warning', title: 'High rebate estimate',
      explanation: `The quote lists a ${rm(claim)} rebate. ` + (rated === undefined
        ? `The household cap is ${rm(cap)}.`
        : `For the stated ${input.inverterKwac} kW inverter, the maximum rebate is ${rm(rated)}.`),
      questionForInstaller: 'How did you calculate the rebate on this quote?',
    }
  }
  if (deducted && atap.rebateDeadline.value !== null) return {
    id, severity: 'warning', title: 'Rebate deducted upfront',
    explanation: `The quoted ${price} already has ${deduction} deducted. The homeowner is paid after commissioning. Payment is not guaranteed. Funds must still be available and commissioning must happen by ${atap.rebateDeadline.value}.`,
    questionForInstaller: 'How much will I need to pay upfront if the rebate has yet to arrive?',
  }
}

function phaseFlag({ input }: FlagContext): Flag | undefined {
  const limit = phaseLimitKwac(input.phase)
  const inverter = input.inverterKwac
  const id = 'exceeds_phase_limit'
  if (inverter != null) {
    if (!validClaim(inverter) || inverter <= limit || atap.capacityLimitRule.value === null) return
    return {
      id, severity: 'warning', title: 'Inverter needs a connection check',
      explanation: `The quoted inverter is ${inverter} kW. The ${input.phase}-phase limit is ${limit} kW. ${atap.capacityLimitRule.value}.`,
      questionForInstaller: 'How will you arrange the connection check and cover its cost?',
    }
  }
  if (!(input.systemKwp > limit)) return
  return {
    id, severity: 'info', title: 'Check the inverter rating',
    explanation: `The quote lists ${input.systemKwp} kWp of panels. The ${limit} kW limit for a ${input.phase}-phase home applies to the inverter, whose rating is missing.`,
    questionForInstaller: 'What is the AC rating of the quoted inverter in kW?',
  }
}

export function quoteFlags(ctx: FlagContext): Flag[] {
  return [yieldFlag, savingsFlag, paybackFlag, sizeFlag, rebateFlag, phaseFlag]
    .map(rule => rule(ctx)).filter((flag): flag is Flag => flag !== undefined)
    .sort((a, b) => severityRank[a.severity] - severityRank[b.severity])
}
