import { describe, expect, it } from 'vitest'
import { calculateBill, lineSen, payable } from '../../src/engine/tariff/bill'

/**
 * Real bills, numbers only. They come from a building's sub-meter that resells power at the
 * Domestic General rates but charges no service tax (0%), so they do not test TNB's 8% SST.
 */
const REAL = [
  { kwh: 690, from: '2026-05-01', to: '2026-05-31', energyRm: 186.51, capacityRm: 31.4, networkRm: 88.67,
    retailRm: 10, eeiRm: -37.95, afaRm: 9.52, taxableRm: 46.29, kwtbbRm: 4.3, totalRm: 292.45 },
  { kwh: 214, from: '2026-07-01', to: '2026-07-31', energyRm: 57.84, capacityRm: 9.74, networkRm: 27.5,
    retailRm: 0, eeiRm: -52.43, afaRm: 0, taxableRm: 0, kwtbbRm: 0, totalRm: 42.65 },
  // The sub-meter kept the normal 600 kWh limit in September.
  { kwh: 812, from: '2026-09-01', to: '2026-09-30', temporaryRules: false, energyRm: 219.48, capacityRm: 36.95,
    networkRm: 104.34, retailRm: 10, eeiRm: -20.3, afaRm: 29.8, taxableRm: 106.67, kwtbbRm: 5.45, totalRm: 385.72 },
]

describe('real bills', () => {
  it.each(REAL)('matches every line to the sen: $kwh kWh', ({ kwh, from, to, temporaryRules, ...lines }) => {
    // The sub-meter does not round to 5 sen, so compare the exact total.
    expect(calculateBill({ kwh, from, to, temporaryRules, sstPct: 0 })).toMatchObject({ ...lines, sstRm: 0 })
  })
})

/**
 * Real TNB bills, numbers only: 8% service tax, and both the normal 600 kWh and the temporary
 * 800 kWh limits. The home has older NEM solar, so these check the charges on imported kWh.
 * `printed` is the bill's current charge after NEM credit, `paid` is that rounded to 5 sen.
 */
const TNB = [
  { kwh: 1231, from: '2026-08-01', to: '2026-08-31', energyRm: 332.74, capacityRm: 56.01, networkRm: 158.18,
    retailRm: 10, eeiRm: 0, afaRm: 46.78, taxableRm: 314.33, sstRm: 25.15, kwtbbRm: 8.75, printed: 90.68, paid: 90.7 },
  { kwh: 1138, from: '2026-09-01', to: '2026-09-30', energyRm: 307.6, capacityRm: 51.78, networkRm: 146.23,
    retailRm: 10, eeiRm: 0, afaRm: 41.76, taxableRm: 172.57, sstRm: 13.81, kwtbbRm: 8.09, printed: 73.66, paid: 73.65 },
  { kwh: 998, from: '2026-10-01', to: '2026-10-31', energyRm: 269.76, capacityRm: 45.41, networkRm: 128.24,
    retailRm: 10, eeiRm: -4.99, afaRm: 36.03, taxableRm: 104.13, sstRm: 8.33, kwtbbRm: 7.01, printed: 61.37, paid: 61.35 },
]

describe('real TNB bills', () => {
  it.each(TNB)('matches every line to the sen: $kwh kWh', ({ kwh, from, to, printed, paid, ...lines }) => {
    const bill = calculateBill({ kwh, from, to })
    expect(bill).toMatchObject(lines)
    // NEM credits energy, capacity and network on every imported kWh and takes the rebate back.
    const net = bill.totalRm - bill.energyRm - bill.capacityRm - bill.networkRm - bill.eeiRm
    expect(net).toBeCloseTo(printed, 8)
    expect(payable(net)).toBe(paid)
  })
})

describe('rules', () => {
  const may = { from: '2026-05-01', to: '2026-05-31' }
  const dec = { from: '2026-12-01', to: '2026-12-31' }

  it('rounds exact half-sen lines up', () => {
    expect(lineSen(690, 4.55)).toBe(3140)
    expect(lineSen(690, 12.85)).toBe(8867)
    expect(lineSen(-690, 4.55)).toBe(-3140)
  })

  it.each([[61.37, 61.35], [61.38, 61.4], [61.32, 61.3], [61.33, 61.35], [91.05, 91.05], [0, 0]])(
    'pays RM%d as RM%d',
    (total, pay) => expect(payable(total)).toBe(pay),
  )

  it('charges 8% service tax by default, on the part above the limit', () => {
    const b = calculateBill({ kwh: 690, ...may })
    expect(b.sstRm).toBe(3.7) // 8% of 46.29
    expect(b.totalRm).toBe(296.15)
  })

  it('limits are "at or below": 600, 300 and 1,500 kWh themselves are not above', () => {
    expect(calculateBill({ kwh: 600, ...may })).toMatchObject({ retailRm: 0, afaRm: 0, sstRm: 0 })
    expect(calculateBill({ kwh: 601, ...may })).toMatchObject({ retailRm: 10, afaRm: 8.29 })
    expect(calculateBill({ kwh: 300, ...may }).kwtbbRm).toBe(0)
    expect(calculateBill({ kwh: 301, ...may }).kwtbbRm).toBeGreaterThan(0)
    expect(calculateBill({ kwh: 1500, ...may }).energyRm).toBe(405.45)
    expect(calculateBill({ kwh: 1501, ...may }).energyRm).toBe(555.82) // higher rate on ALL kWh
  })

  it('efficiency rebate tiers include their upper bound and end at 1,000 kWh', () => {
    expect(calculateBill({ kwh: 200, ...may }).eeiRm).toBe(-50)
    expect(calculateBill({ kwh: 201, ...may }).eeiRm).toBe(-49.25) // 49.245
    expect(calculateBill({ kwh: 1000, ...may }).eeiRm).toBe(-5)
    expect(calculateBill({ kwh: 1001, ...may }).eeiRm).toBe(0)
  })

  it('raises the limit to 800 kWh only in Sep-Dec 2026, and only with temporary rules', () => {
    expect(calculateBill({ kwh: 700, ...dec })).toMatchObject({ retailRm: 0, afaRm: 0, sstRm: 0 })
    expect(calculateBill({ kwh: 700, ...dec, temporaryRules: false })).toMatchObject({ retailRm: 10, afaRm: 26.53 })
    expect(calculateBill({ kwh: 700, from: '2026-08-01', to: '2026-08-31' }).retailRm).toBe(10)
  })

  it('splits AFA by month when a bill crosses a month end', () => {
    // 15 days of May (1.38 sen) + 15 days of June (2.59 sen), 350 kWh each
    expect(calculateBill({ kwh: 700, from: '2026-05-17', to: '2026-06-15' }).afaRm).toBe(13.9) // 4.83 + 9.07
  })

  it('charges only August days when a bill crosses into the temporary 800 kWh limit', () => {
    const b = calculateBill({ kwh: 700, from: '2026-08-17', to: '2026-09-15' })
    expect(b.retailRm).toBe(5)
    expect(b.afaRm).toBe(13.3) // 350 kWh x 3.80 sen
  })

  it('a zero-kWh bill is zero', () => {
    expect(calculateBill({ kwh: 0, ...may }).totalRm).toBe(0)
  })

  it.each([
    [{ kwh: -1, ...may }],
    [{ kwh: NaN, ...may }],
    [{ kwh: 100, from: '2026-02-30', to: '2026-03-30' }],
    [{ kwh: 100, from: '2026-05-01', to: '2026-05-27' }],
    [{ kwh: 100, from: '2026-05-01', to: '2026-06-30' }],
    [{ kwh: 100, from: '2026-05-31', to: '2026-05-01' }],
    [{ kwh: 100, sstPct: -1, ...may }],
  ])('rejects bad input %j', (bad) => {
    expect(() => calculateBill(bad)).toThrow()
  })

  it('refuses a month with no announced AFA instead of using a forecast', () => {
    expect(() => calculateBill({ kwh: 700, from: '2027-01-01', to: '2027-01-31' })).toThrow(/AFA/)
  })
})

// Worked out by hand from the written rules by a second checker, not from the code.
describe('hand-calculated bills', () => {
  it.each([
    [690, '2026-05-01', '2026-05-31', 296.15],
    [1000, '2026-05-01', '2026-05-31', 485.43],
    [1501, '2026-07-01', '2026-07-31', 936.58],
    [750, '2026-12-01', '2026-12-31', 304.28],
    [900, '2026-12-01', '2026-12-31', 445.81],
    [333, '2026-05-01', '2026-05-31', 79.27],
    [700, '2026-05-17', '2026-06-15', 304.84],
    [700, '2026-08-17', '2026-09-15', 297.31],
    [1001, '2026-08-20', '2026-09-18', 510.76],
  ])('%i kWh, %s to %s', (kwh, from, to, totalRm) => {
    expect(calculateBill({ kwh, from, to }).totalRm).toBe(totalRm)
  })
})
