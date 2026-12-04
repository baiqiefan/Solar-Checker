import { expect, it } from 'vitest'
import { fitPackagePrices, sweepPriceRm } from '../../src/engine/finance/packagePrices.js'

it('fits a fixed cost and cost per kWp to all the package prices', () => {
  // Mean size 2, mean price 1,600. Slope = (400 + 200) / (1 + 1) = 300.
  expect(fitPackagePrices([[1, 1200], [2, 1800], [3, 1800]])).toEqual({ fixed: 1000, perKwp: 300 })
})

it('keeps the quoted package price and extends the estimate beyond the list', () => {
  // For the 8.06 kWp package, multiply the fitted price by 21,499 / (8,016.588 + 1,516.1493 × 8.06).
  expect(sweepPriceRm(8.06, 8.06, 21499)).toBe(21499)
  expect(sweepPriceRm(5, 8.06, 21499)).toBeCloseTo(16570.20, 2)
  expect(sweepPriceRm(15, 8.06, 21499)).toBeCloseTo(32677.38, 2)
})
