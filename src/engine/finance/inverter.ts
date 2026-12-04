import type { SimInput } from '../../lib/types.js'
import { inverterKwac } from '../simulate.js'
import { financeOptions, nonnegative } from './options.js'

export const inverterPriceSource = 'https://trexon.my/blog/how-much-does-solar-cost-malaysia-2026'
export const inverterPriceMonth = 'October 2026'
// Huawei, the highest-priced brand listed. Installation is advertised at RM300–600.
const prices = [[3, 2800], [5, 4200], [8, 5800], [10, 7200]] as const
const installationRm = 600
export const [largestListedKwac, largestPriceRm] = prices[prices.length - 1]

export function estimatedInverterCostRm(kwac: number) {
  nonnegative('inverterKwac', kwac)
  if (kwac === 0) return 0
  for (const [size, price] of prices) if (kwac <= size) return price + installationRm
  return (largestPriceRm + installationRm) / largestListedKwac * kwac
}

export function financeForSystem(input: SimInput) {
  const options = financeOptions(input.finance)
  const inverterReplacementCostRm = options.inverterReplacementCostRm ?? estimatedInverterCostRm(inverterKwac(input))
  return { ...options, inverterReplacementCostRm }
}
