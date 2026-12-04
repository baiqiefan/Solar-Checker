import type { SimInput } from '../../lib/types.js'

export const label = 'Advertised package, not a real quote'
export const asOf = 'October 2026'
export const sources = [
  'https://trexon.my/pricing',
  'https://trexon.my/blog/how-much-does-solar-cost-malaysia-2026',
]

const systemKwp = 6.82
export const monthlyKwh = Array<number>(12).fill(systemKwp * 105)
export const sellerExample = "The seller's example uses 716.1 kWh a month and uses about 40% of the solar power at home."
export const guesses = [
  'We use a home in central Kuala Lumpur for this example.',
  'We use a roof slope of 20 degrees. The roof direction is unknown, so we use south (180 degrees).',
  'We assume someone is home all day and the air conditioning runs for 6 hours each night.',
]

export const demoInput: SimInput = {
  lat: 3.14, lon: 101.69, tiltDeg: 20, azimuthDeg: 180,
  systemKwp, inverterKwac: 5, phase: 'single', monthlyKwh, occupancy: 'home_all_day', airconNightHours: 6,
  systemPriceRm: 17499, includeRebate: false, quoteClaims: { monthlySavingsRm: 210, paybackYears: 6.9 },
}
