import { describe, expect, it } from 'vitest'
import { calculateAtapBill } from '../../src/engine/atap/bill'

const jan = { from: '2026-01-01', to: '2026-01-31', inverterKwac: 15 }

describe('Solar ATAP bill', () => {
  it('matches every line of TNB’s sample bill', () => {
    const b = calculateAtapBill({ importKwh: 430, exportKwh: 317, ...jan })
    expect(b.gross).toMatchObject({ energyRm: 116.23, capacityRm: 19.57, networkRm: 55.26, eeiRm: -62.35, kwtbbRm: 2.06 })
    expect(b).toMatchObject({
      maxCreditKwh: 2325, creditedKwh: 317, forfeitedKwh: 0, creditRm: 85.69, eeiTakenBackRm: 45.97, totalRm: 91.05, payableRm: 91.05,
    })
  })

  it('credits no more than was imported, and loses the rest', () => {
    const b = calculateAtapBill({ importKwh: 200, exportKwh: 500, ...jan })
    expect(b).toMatchObject({ creditedKwh: 200, forfeitedKwh: 300, creditRm: 54.06, eeiTakenBackRm: 50 })
    expect(b.totalRm).toBe(34.8) // 200 x (4.55 + 12.85) sen: network and capacity stay
  })

  it('credits no more than kWac x 5 x days', () => {
    const b = calculateAtapBill({ importKwh: 900, exportKwh: 800, ...jan, inverterKwac: 3 })
    expect(b).toMatchObject({ maxCreditKwh: 465, creditedKwh: 465, forfeitedKwh: 335 })
  })

  it('equals the normal bill when nothing is exported', () => {
    const b = calculateAtapBill({ importKwh: 700, exportKwh: 0, ...jan })
    expect(b.totalRm).toBe(b.gross.totalRm)
  })

  it('credit never reduces AFA or the retail charge', () => {
    const b = calculateAtapBill({ importKwh: 700, exportKwh: 700, ...jan, from: '2026-05-01', to: '2026-05-31' })
    expect(b.totalRm! - (b.gross.totalRm - 189.21 + 38.5)).toBeCloseTo(0, 8)
    expect(b.totalRm!).toBeGreaterThan(b.gross.afaRm + b.gross.retailRm)
  })

  it('gives null above 1,500 kWh, where the credit rate is not confirmed', () => {
    const b = calculateAtapBill({ importKwh: 1600, exportKwh: 100, ...jan })
    expect(b).toMatchObject({ creditRm: null, eeiTakenBackRm: null, totalRm: null, payableRm: null })
    expect(calculateAtapBill({ importKwh: 1600, exportKwh: 0, ...jan }).totalRm).toBeGreaterThan(0)
  })

  it('uses the normal 600 kWh limit for solar homes in Dec 2026', () => {
    const b = calculateAtapBill({ importKwh: 700, exportKwh: 0, inverterKwac: 5, from: '2026-12-01', to: '2026-12-31' })
    expect(b.gross.retailRm).toBe(10)
  })

  it.each([{ importKwh: -1 }, { exportKwh: NaN }, { inverterKwac: -2 }])('rejects bad input %j', (bad) => {
    expect(() => calculateAtapBill({ importKwh: 1, exportKwh: 1, ...jan, ...bad })).toThrow()
  })
})

// Worked out by hand from the written rules by a second checker, not from the code.
describe('hand-calculated solar bills', () => {
  it.each([
    [650, 400, 5, '2026-01-01', '2026-01-31', 145.42],
    [350, 600, 5, '2026-05-01', '2026-05-31', 62.22],
    [900, 800, 3, '2026-05-01', '2026-05-31', 310.05],
  ])('import %i, export %i, %i kWac', (importKwh, exportKwh, inverterKwac, from, to, totalRm) => {
    expect(calculateAtapBill({ importKwh, exportKwh, inverterKwac, from, to }).totalRm).toBe(totalRm)
  })
})
