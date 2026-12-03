import type { FinanceOptions, Scenario } from '../../lib/types.js'
import { atap } from '../atap/constants.js'
import { req } from '../constant.js'
import { simulateYear, type YearInput } from '../simulate.js'
import { uniqueIrrPct } from './irr.js'
import { annualRate, DEFAULT_DISCOUNT_PCT, financeOptions, finite, nonnegative } from './options.js'

interface CashFlowInput {
  /** From projectSavings: one value per year of the horizon, before electricity price increases. */
  yearlySavingsRm: CashFlows
  netCostRm: number
  finance?: FinanceOptions
}

type CashFlows = readonly (number | null)[]

/**
 * Savings for every year, with the bills worked out again as the panels wear.
 * After the Solar ATAP contract ends, exports earn nothing.
 */
export function projectSavings(
  input: YearInput,
  solar: Parameters<typeof simulateYear>[1],
  scenario: Scenario,
  finance?: FinanceOptions,
): (number | null)[] {
  const { horizonYears, degradationPctPerYear } = financeOptions(finance)
  const term = req(atap.contractYears, 'atap.contractYears')
  const keep = 1 - degradationPctPerYear / 100
  let year = simulateYear(input, solar, scenario)
  return Array.from({ length: horizonYears }, (_, i) => {
    if (i > 0 && keep < 1) year = simulateYear(input, solar, scenario, keep ** i)
    return i < term ? year.year1SavingsRm : year.year1SavingsNoCreditRm
  })
}

export function buildCashFlows({ yearlySavingsRm, netCostRm, finance }: CashFlowInput) {
  const options = financeOptions(finance)
  nonnegative('netCostRm', netCostRm)
  if (yearlySavingsRm.length !== options.horizonYears) {
    throw new RangeError(`yearlySavingsRm needs ${options.horizonYears} values`)
  }
  for (const savings of yearlySavingsRm) if (savings !== null) finite('yearly savings', savings)

  const priceGrowth = 1 + options.tariffEscalationPctPerYear / 100
  const flows: (number | null)[] = [netCostRm === 0 ? 0 : -netCostRm]
  for (let year = 1; year <= options.horizonYears; year++) {
    const savings = yearlySavingsRm[year - 1]
    const cost = year === options.inverterReplacementYear ? options.inverterReplacementCostRm ?? 0 : 0
    flows.push(savings === null ? null : finite('annual cash flow', savings * priceGrowth ** (year - 1) - cost))
  }
  return flows
}

function knownFlows(flows: CashFlows): flows is readonly number[] {
  if (!flows.length) throw new RangeError('cash flows must include year zero')
  for (const flow of flows) if (flow !== null) finite('cash flow', flow)
  return !flows.includes(null)
}

function discountedFlows(flows: CashFlows, discountRatePct: number) {
  annualRate('discountRatePct', discountRatePct)
  if (!knownFlows(flows)) return null
  const factor = (100 + discountRatePct) / 100
  return flows.map((cash, year) => cash === 0 ? 0 : finite('discounted cash flow', cash / factor ** year))
}

export function npv(flows: CashFlows, discountRatePct = DEFAULT_DISCOUNT_PCT): number | null {
  const discounted = discountedFlows(flows, discountRatePct)
  return discounted && finite('NPV', discounted.reduce((balance, cash) => balance + cash, 0))
}

export function irrPct(flows: CashFlows): number | null {
  return knownFlows(flows) ? uniqueIrrPct(flows) : null
}

export function simplePayback(flows: CashFlows): number | null {
  if (!knownFlows(flows)) return null
  let balance = flows[0]
  let largestBalance = Math.abs(balance)
  let crossing = 0
  for (let year = 1; year < flows.length; year++) {
    const before = balance
    balance = finite('cumulative cash flow', before + flows[year])
    largestBalance = Math.max(largestBalance, Math.abs(balance))
    // An exactly repaid balance can differ from zero by floating-point roundoff.
    if (Math.abs(balance) <= Number.EPSILON * largestBalance) {
      balance = 0
      largestBalance = 0
    }
    if (before < 0 && balance >= 0) crossing = balance === 0 ? year : year - 1 - before / flows[year]
  }
  return balance < 0 ? null : crossing
}

export function discountedPayback(flows: CashFlows, discountRatePct = DEFAULT_DISCOUNT_PCT): number | null {
  const discounted = discountedFlows(flows, discountRatePct)
  return discounted && simplePayback(discounted)
}
