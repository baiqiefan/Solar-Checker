import type { SimInput, SizeSweepPoint } from '../../lib/types.js'
import { phaseLimitKwac, type simulateYear } from '../simulate.js'
import { buildCashFlows, npv, projectSavings, simplePayback } from './cashflow.js'
import { netCostRm } from './rebate.js'

export function sizeSweep(input: SimInput, solar: Parameters<typeof simulateYear>[1]) {
  if (!Number.isFinite(input.systemKwp) || input.systemKwp <= 0) throw new RangeError('systemKwp must be finite and > 0')
  const unitPrice = input.systemPriceRm / input.systemKwp
  const limit = phaseLimitKwac(input.phase)
  const points: SizeSweepPoint[] = []
  let best: SizeSweepPoint | undefined
  for (let kwp = 1; kwp <= limit; kwp += 0.5) {
    const priceRm = unitPrice * kwp
    const cost = netCostRm({ price: priceRm, kwac: kwp, includeRebate: input.includeRebate })
    const candidate = { ...input, systemKwp: kwp, inverterKwac: kwp }
    const yearlySavingsRm = projectSavings(candidate, solar, 'mid', input.finance)
    const flows = buildCashFlows({ yearlySavingsRm, netCostRm: cost, finance: input.finance })
    const npvRm = npv(flows, input.finance?.discountRatePct)
    const point = { kwp, priceRm, npvRm, simplePaybackYears: simplePayback(flows), year1SavingsRm: yearlySavingsRm[0] }
    points.push(point)
    if (npvRm !== null && npvRm > (best?.npvRm ?? -Infinity)) best = point
  }
  return { points, bestSizeKwp: best?.kwp ?? null }
}
