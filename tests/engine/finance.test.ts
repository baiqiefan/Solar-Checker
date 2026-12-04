import { describe, expect, it } from 'vitest'
import type { SimInput } from '../../src/lib/types.js'
import { financeAssumptions } from '../../src/engine/finance/assumptions.js'
import { buildCashFlows, discountedPayback, irrPct, npv, projectSavings, simplePayback } from '../../src/engine/finance/cashflow.js'
import { estimatedInverterCostRm } from '../../src/engine/finance/inverter.js'
import { netCostRm, rebateRm } from '../../src/engine/finance/rebate.js'
import { sizeSweep } from '../../src/engine/finance/sweep.js'
import { simulateYear } from '../../src/engine/simulate.js'

// RM100 a year with export credit for 10 years, then RM40.
const savings = [...Array<number>(10).fill(100), ...Array<number>(15).fill(40)]
const project = { yearlySavingsRm: savings, netCostRm: 150 }

describe('installed inverter price', () => {
  it.each([[0, 0], [0.1, 3400], [3, 3400], [3.01, 4800], [5, 4800], [5.01, 6400],
    [8, 6400], [8.01, 7800], [10, 7800], [10.5, 8190], [15, 11700]])('%s kW costs RM%s', (kwac, cost) => {
    expect(estimatedInverterCostRm(kwac)).toBe(cost)
  })

  it.each([-1, NaN, Infinity, -Infinity])('rejects %s kW', kwac => {
    expect(() => estimatedInverterCostRm(kwac)).toThrow(/inverterKwac/)
  })
})

describe('cash flows and returns', () => {
  it('applies price increases from year two and the replacement cost in its year', () => {
    expect(buildCashFlows(project)).toEqual([-150, ...savings]) // No price increase, no inverter quote.
    const finance = { tariffEscalationPctPerYear: 100, inverterReplacementCostRm: 80 }
    const cash = buildCashFlows({ ...project, finance })
    expect(cash.slice(0, 4)).toEqual([-150, 100, 200, 400])
    expect(cash[12]).toBe(40 * 2 ** 11 - 80)
  })

  it('discounts year-end savings and interpolates the recovery within a year', () => {
    // At 25%, PVs of RM125 and RM156.25 are RM100 each. The RM150 outlay leaves NPV RM50.
    const flows = [-150, 125, 156.25]
    expect(npv(flows, 25)).toBe(50)
    expect(discountedPayback(flows, 25)).toBe(1.5)
    expect(simplePayback(flows)).toBeCloseTo(1 + 25 / 156.25)
    expect(npv([-100, 104])).toBeCloseTo(0) // Default discount is 4%.
    expect(discountedPayback([-100, 110], 10)).toBe(1)
  })

  it('requires recovery to survive the replacement and the rest of the horizon', () => {
    // Balances are -100, 0, 100, -50, 50. Final recovery is halfway through year 4.
    expect(simplePayback([-100, 100, 100, -150, 100])).toBe(3.5)
    // At 100% discount, present values are -100, 100, 100, -150, 100.
    expect(discountedPayback([-100, 200, 400, -1200, 1600], 100)).toBe(3.5)
    expect(simplePayback([-100, 100, 100, -150])).toBeNull()
    expect(simplePayback([0, 100, -100])).toBe(0)
    expect(simplePayback([0, -20, 80])).toBe(1.25)
    expect(simplePayback([-1, ...Array(10).fill(0.1)])).toBe(10) // Ten 10-sen payments repay RM1 exactly.
  })

  it('returns the only distinct IRR, including a loss or a repeated root', () => {
    expect(irrPct([-80, 100])).toBeCloseTo(25)
    expect(irrPct([-100, 80])).toBeCloseTo(-20)
    expect(irrPct([-100, 100])).toBe(0)
    // With g = 1+r, -100g² + 300g - 225 = -100(g - 1.5)².
    expect(irrPct([-100, 300, -225])).toBeCloseTo(50)
    // -(g-2)(g²+1) has only one positive root despite three changes of sign.
    expect(irrPct([-1, 2, -1, 2])).toBeCloseTo(100)
  })

  it('leaves IRR unknown when absent or ambiguous', () => {
    // -100(g-1.1)(g-1.2) has two gains. -(g-.5)(g-2) has a loss and a gain.
    expect(irrPct([-100, 230, -132])).toBeNull()
    expect(irrPct([-1, 2.5, -1])).toBeNull()
    // -(g-2)(g-2-d) has distinct roots even for small d. -(g-2)² - d² has none.
    const d = 2 ** -24
    expect(irrPct([-1, 4 + d, -4 - 2 * d])).toBeNull()
    expect(irrPct([-1, 4, -4 - d ** 2])).toBeNull()
    expect(irrPct([-100, 10, -100])).toBeNull()
    expect(irrPct([0, 100])).toBeNull()
    expect(irrPct([0, 0, 0])).toBeNull()
  })

  it('preserves known cash flows but leaves every metric null when export credit is unknown', () => {
    const flows = buildCashFlows({ ...project, yearlySavingsRm: [null, ...savings.slice(1)] })
    expect(flows[0]).toBe(-150)
    expect(flows[1]).toBeNull()
    expect(flows[11]).toBe(40)
    for (const metric of [npv, irrPct, simplePayback, discountedPayback]) expect(metric(flows)).toBeNull()
  })

  it.each([
    { horizonYears: 0 }, { horizonYears: 41 }, { horizonYears: 1.5 }, { horizonYears: NaN },
    { degradationPctPerYear: -1 }, { degradationPctPerYear: 101 }, { degradationPctPerYear: NaN },
    { tariffEscalationPctPerYear: -100 }, { tariffEscalationPctPerYear: Infinity },
    { discountRatePct: -101 }, { discountRatePct: NaN },
    { inverterReplacementYear: 0 }, { inverterReplacementYear: 1.5 }, { inverterReplacementYear: Infinity },
    { inverterReplacementCostRm: -1 }, { inverterReplacementCostRm: NaN },
  ])('rejects invalid finance options: %j', finance => {
    expect(() => buildCashFlows({ ...project, finance })).toThrow()
  })

  it('checks savings, costs and direct metric inputs', () => {
    for (const override of [{ netCostRm: -1 }, { netCostRm: NaN }, { yearlySavingsRm: savings.slice(1) }, { yearlySavingsRm: [...savings.slice(1), NaN] }]) {
      expect(() => buildCashFlows({ ...project, ...override })).toThrow()
    }
    expect(() => npv([null, NaN])).toThrow()
    expect(() => discountedPayback([null, 10], -100)).toThrow()
    expect(npv([-100, 75], -25)).toBe(0) // RM75 / 0.75 = RM100.
  })
})

const home: SimInput = {
  lat: 3, lon: 101, tiltDeg: 10, azimuthDeg: 180, systemKwp: 2, inverterKwac: 0.1, phase: 'single',
  monthlyKwh: Array(12).fill(100), occupancy: 'home_all_day', airconNightHours: 0,
  systemPriceRm: 1120, includeRebate: true, finance: { horizonYears: 1, discountRatePct: 0 },
}
const solar = {
  weatherYear: 2023,
  hourlyKwhPerKwp: Array.from({ length: 8760 }, (_, h) => h % 24 >= 6 && h % 24 < 18 ? 1 : 0),
}

describe('savings as panels wear', () => {
  it('works the bills out again each year and drops export credit after year 10', () => {
    // 2 kWp at 50% loss a year: output 24, 12, 6 kWh a day against 60 kWh of daytime use a month.
    // Even 6 kWh a day (180 a month) covers it, so home use saves the same RM139.92.
    const wear = { horizonYears: 3, degradationPctPerYear: 50 }
    const big = { ...home, inverterKwac: 2 }
    expect(projectSavings(big, solar, 'mid', wear)).toEqual([149.64, 149.64, 149.64])
    const long = projectSavings(big, solar, 'mid', { horizonYears: 12, degradationPctPerYear: 0 })
    expect(long).toEqual([...Array(10).fill(149.64), 139.92, 139.92])
    expect(projectSavings(big, solar, 'mid', { horizonYears: 3, degradationPctPerYear: 100 })).toEqual([149.64, 0, 0])
  })

  it('wears the panels before the inverter limit', () => {
    // Panels make 2 kW, the inverter passes 0.5 kW: losing half the panel output changes nothing.
    const year = (factor: number) => simulateYear({ ...home, inverterKwac: 0.5 }, solar, 'mid', factor)
    expect(year(0.5)).toEqual(year(1))
    expect(year(0.1).months[0].generationKwh).toBeLessThan(year(1).months[0].generationKwh)
    for (const bad of [-0.1, 1.1, NaN]) expect(() => year(bad)).toThrow(/outputFactor/)
  })
})

describe('monthly bills, rebate and size sweep', () => {
  it('sums gross import savings in sen before crediting exports', () => {
    // RM19.43 on 100 kWh. Solar covers the 60 daytime kWh. At 40 kWh the lines are
    // 10.81 + 1.82 + 5.14 - 10 = RM7.77. The net export credit is 10.81 - 10 = RM0.81.
    const year = simulateYear({ ...home, inverterKwac: 2 }, solar, 'mid')
    expect(year.year1SavingsNoCreditRm).toBe(139.92) // 12 x (19.43 - 7.77)
    expect(year.year1SavingsRm).toBe(149.64) // 12 x (19.43 - 7.77 + 0.81)
  })

  it('caps the rebate per household and floors the net price at zero', () => {
    expect(rebateRm(1.25)).toBe(750) // 1.25 kWac x RM600/kWac
    expect(rebateRm(8)).toBe(3000)
    expect(netCostRm({ price: 500, kwac: 1.25, includeRebate: true })).toBe(0)
    expect(netCostRm({ price: 500, kwac: 1.25, includeRebate: false })).toBe(500)
    expect(() => rebateRm(NaN)).toThrow()
    expect(() => netCostRm({ price: -1, kwac: 1, includeRebate: false })).toThrow()
    expect(() => netCostRm({ price: 1, kwac: -1, includeRebate: false })).toThrow()
  })

  it('scales prices to the quote and sizes each inverter independently of the quoted inverter', () => {
    const { points, bestSizeKwp } = sizeSweep(home, solar)
    expect(points.map(p => p.kwp)).toEqual([1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5])
    // At 1.5 kWp: 1120 × (8016.588 + 1516.1493 × 1.5) / (8016.588 + 1516.1493 × 2).
    // RM1,043.1557 less RM900 rebate costs RM143.1557. One year's savings are RM149.64.
    expect(points[1].priceRm).toBeCloseTo(1043.1557, 4)
    expect(points[1].year1SavingsRm).toBe(149.64)
    expect(points[1].npvRm).toBeCloseTo(6.4843, 4)
    expect(points[1].simplePaybackYears).toBeCloseTo(143.1557 / 149.64, 6)
    // The quoted 2 kWp keeps its price and its 0.1 kWac inverter, so it saves little; 2.5 kWp does best.
    expect(points[2].priceRm).toBe(1120)
    expect(points[2].year1SavingsRm).toBeLessThan(points[1].year1SavingsRm!)
    expect(bestSizeKwp).toBe(2.5)
    const without = sizeSweep({ ...home, includeRebate: false }, solar)
    expect(without.points[0].npvRm).toBeCloseTo(149.64 - 966.3115, 4)
    expect(without.bestSizeKwp).toBe(1) // Highest NPV even when all lose money.
  })

  it('picks the smaller tied size and evaluates the three-phase limit', () => {
    // At 0.25 kWh/kWp per daylight hour, 1 kWp produces only 84 kWh in February.
    // 1.5 kWp produces 126 kWh, covers the daytime load and earns the full monthly credit.
    // From 1.5 to 5 kWp the rebate covers the estimated price, so these sizes tie on NPV.
    const dimmer = { ...solar, hourlyKwhPerKwp: solar.hourlyKwhPerKwp.map(v => v / 4) }
    const { points, bestSizeKwp } = sizeSweep({ ...home, phase: 'three', systemPriceRm: 900 }, dimmer)
    expect(points).toHaveLength(29)
    expect(points[28].kwp).toBe(15)
    expect(points[8].npvRm).toBe(points[1].npvRm)
    expect(bestSizeKwp).toBe(1.5)
  })

  it('uses each inverter size for estimates and the same entered cost for every size', () => {
    const finance = { ...home.finance, inverterReplacementYear: 1 }
    const estimated = sizeSweep({ ...home, finance }, solar).points
    const entered = sizeSweep({ ...home, finance: { ...finance, inverterReplacementCostRm: 125 } }, solar).points
    for (const [i, point] of estimated.entries()) {
      const cost = point.kwp <= 3 ? 3400 : 4800
      expect(point.npvRm).toBeCloseTo(entered[i].npvRm! + 125 - cost, 8)
    }
  })

  it('keeps gross savings available when the import tier makes all NPVs unknown', () => {
    const highLoad: SimInput = { ...home, inverterKwac: 2, monthlyKwh: Array(12).fill(1650), occupancy: 'out_weekdays', airconNightHours: 12 }
    const noon = { ...solar, hourlyKwhPerKwp: solar.hourlyKwhPerKwp.map((_, h) => h % 24 === 12 ? 1 : 0) }
    // Only one hour of solar per day. Imports stay above 1,500 kWh and some weekday exports earn an unknown rate.
    const year = simulateYear(highLoad, noon, 'mid')
    expect(year.year1SavingsRm).toBeNull()
    expect(year.year1SavingsNoCreditRm).toBeGreaterThan(0)
    const { points, bestSizeKwp } = sizeSweep(highLoad, noon)
    expect(points.every(p => p.npvRm === null && p.simplePaybackYears === null)).toBe(true)
    expect(bestSizeKwp).toBeNull()
  })

  it.each([0, -1, NaN, Infinity])('rejects a quoted size of %s', systemKwp => {
    expect(() => sizeSweep({ ...home, systemKwp }, solar)).toThrow(/systemKwp/)
  })
})

describe('homeowner assumptions', () => {
  it('reports defaults and identifies the seller behind the estimate', () => {
    const rows = financeAssumptions({ ...home, finance: undefined, includeRebate: false })
    const values = Object.fromEntries(rows.map(row => [row.id, row.value]))
    expect(values).toMatchObject({
      'finance.horizonYears': 25, 'finance.degradationPctPerYear': 0.5, 'finance.tariffEscalationPctPerYear': 0,
      'finance.discountRatePct': 4, 'finance.inverterReplacementYear': 12, 'finance.exportCredit': 10,
      'finance.applicationFee': 7.5,
    })
    const replacement = rows.find(row => row.id === 'finance.inverterReplacementCostRm')
    expect(replacement).toMatchObject({ value: 3400, unit: 'RM' })
    expect(replacement?.source).toMatch(/estimate.*one seller.*advertised.*October 2026.*https:\/\/trexon\.my/i)
    expect(values['finance.degradationModel']).toMatch(/worked out again/)
    expect(values['finance.sweepPrice']).toMatch(/fixed cost.*cost per kWp.*match your quote/)
    expect(values['finance.sweepPrice']).toMatch(/below 5\.58 kWp.*above 14\.88 kWp.*less certain/i)
    const source = rows.find(row => row.id === 'finance.sweepPrice')?.source
    expect(source).toContain('October 2026')
    expect(source).toContain('https://trexon.my/blog/how-much-does-solar-cost-malaysia-2026')
    expect(source).toContain('https://trexon.my/pricing')
    expect(rows.some(row => row.id === 'finance.rebate')).toBe(false)
  })

  it('identifies a price scaled above the largest listed inverter', () => {
    const rows = financeAssumptions({ ...home, inverterKwac: 12 })
    expect(rows.find(row => row.id === 'finance.inverterReplacementCostRm')).toMatchObject({
      label: expect.stringMatching(/scaled up from 10 kW/), value: 9360,
    })
    const entered = financeAssumptions({ ...home, inverterKwac: 12, finance: { inverterReplacementCostRm: 9000 } })
    expect(entered.find(row => row.id === 'finance.inverterReplacementCostRm')?.label).not.toMatch(/scaled/)
  })

  it('reports entered settings and the contingent rebate based on AC capacity', () => {
    const finance = { horizonYears: 8, degradationPctPerYear: 1, tariffEscalationPctPerYear: 2,
      discountRatePct: 3, inverterReplacementYear: 7, inverterReplacementCostRm: 0 }
    const rows = financeAssumptions({ ...home, finance })
    for (const [key, value] of Object.entries(finance)) {
      expect(rows.find(row => row.id === `finance.${key}`)).toMatchObject({ value, source: 'Entered finance assumption' })
    }
    expect(rows.find(row => row.id === 'finance.sweepPrice')?.value).toMatch(/every size.*entered/i)
    // The quote states 0.1 kWac, so the estimate is RM60 even though the panels are 2 kWp.
    const rebate = rows.find(row => row.id === 'finance.rebate')
    expect(rebate?.value).toBe(60)
    expect(rebate?.label).toMatch(/2026-12-31.*not guaranteed/)
    expect(rebate?.source).toContain('seda.gov.my')
  })
})
