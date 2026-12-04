// Trexon advertised installed packages with a Solis inverter, in kWp and RM.
export const packagePriceSource = 'Trexon, October 2026 (https://trexon.my/blog/how-much-does-solar-cost-malaysia-2026 and https://trexon.my/pricing)'
const packages = [
  [5.58, 15999], [6.82, 17499], [7.44, 17999], [8.06, 21499], [8.68, 21999],
  [9.92, 23999], [10.54, 24499], [12.40, 26999], [14.88, 29499],
] as const

export function fitPackagePrices(points: readonly (readonly [kwp: number, priceRm: number])[]) {
  const meanKwp = points.reduce((sum, [kwp]) => sum + kwp, 0) / points.length
  const meanPrice = points.reduce((sum, [, price]) => sum + price, 0) / points.length
  let crossProduct = 0
  let sumSquares = 0
  for (const [kwp, price] of points) {
    crossProduct += (kwp - meanKwp) * (price - meanPrice)
    sumSquares += (kwp - meanKwp) ** 2
  }
  const perKwp = crossProduct / sumSquares
  return { fixed: meanPrice - perKwp * meanKwp, perKwp }
}

const { fixed, perKwp } = fitPackagePrices(packages)

export function sweepPriceRm(kwp: number, quotedKwp: number, quotedPrice: number) {
  if (kwp === quotedKwp) return quotedPrice
  return quotedPrice * ((fixed + perKwp * kwp) / (fixed + perKwp * quotedKwp))
}
