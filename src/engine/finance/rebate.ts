import { atap } from '../atap/constants.js'
import { req } from '../constant.js'
import { nonnegative } from './options.js'

export function rebateRm(kwac: number): number {
  nonnegative('kwac', kwac)
  return Math.min(kwac * req(atap.rebateRate, 'atap.rebateRate'), req(atap.rebateCap, 'atap.rebateCap'))
}

interface RebateInput {
  price: number
  kwac: number
  includeRebate: boolean
}

export function netCostRm({ price, kwac, includeRebate }: RebateInput): number {
  nonnegative('price', price)
  nonnegative('kwac', kwac)
  if (typeof includeRebate !== 'boolean') throw new TypeError('includeRebate must be a boolean')
  return includeRebate ? Math.max(0, price - rebateRm(kwac)) : price
}
