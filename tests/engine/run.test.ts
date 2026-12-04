import { describe, expect, it } from 'vitest'
import { runEngine } from '../../src/engine/run'
import type { SolarSeries } from '../../src/engine/solar/pvgis'
import { adaptSimResult } from '../../src/lib/solarAnalysis'
import type { SimInput } from '../../src/lib/types'
import fixture from '../fixtures/solar-kl.json'

const solar = {
  ...fixture, source: 'PVGIS-ERA5', lat: 3.14, lon: 101.69, tiltDeg: 10, azimuthDeg: 180, lossPct: 14,
} as unknown as SolarSeries
const input: SimInput = {
  lat: 3.139, lon: 101.687, tiltDeg: 10, azimuthDeg: 180, systemKwp: 5, phase: 'single',
  monthlyKwh: new Array<number>(12).fill(700), occupancy: 'out_weekdays', airconNightHours: 6,
  systemPriceRm: 20000, includeRebate: false,
}
const base = runEngine(input, solar)

describe('runEngine', () => {
  it('gives a complete real result', () => {
    const { result } = base
    expect(result.isMock).toBe(false)
    expect(result.sizeSweep).toHaveLength(9)
    expect(result.bestSizeKwp).toBe(3)
    for (const s of Object.values(result.scenarios)) {
      expect(s.months).toHaveLength(12)
      for (const v of [s.year1SavingsRm, s.simplePaybackYears, s.discountedPaybackYears, s.npvRm, s.irrPct]) {
        expect(Number.isFinite(v)).toBe(true)
      }
    }
    const { low, mid, high } = result.scenarios
    expect(low.npvRm!).toBeLessThan(mid.npvRm!)
    expect(mid.npvRm!).toBeLessThan(high.npvRm!)
  })

  it('agrees with the size sweep at the quoted size', () => {
    const point = base.result.sizeSweep.find((p) => p.kwp === 5)!
    expect(point.npvRm).toBeCloseTo(base.result.scenarios.mid.npvRm!, 6)
    expect(point.simplePaybackYears).toBeCloseTo(base.result.scenarios.mid.simplePaybackYears!, 6)
  })

  it('projection starts at minus the cost and ends at the undiscounted total', () => {
    const { projection, modeledYears, initialCostRm } = base.supplement
    expect(projection).toHaveLength(26)
    expect(modeledYears).toBe(25)
    expect(initialCostRm).toBe(20000)
    expect(projection[0]).toEqual({ year: 0, grossSavingsRm: 0, netCashFlowRm: -20000 })
    expect(projection[1].grossSavingsRm).toBeCloseTo(base.result.scenarios.mid.year1SavingsRm!, 8)
    for (const p of projection) expect(p.netCashFlowRm).toBeCloseTo(p.grossSavingsRm! - 20000 - (p.year >= 12 ? 4800 : 0), 6)
    expect(base.supplement.limitations[0]).toMatch(/^One inverter replacement is included\..*estimated/)
    // The simple payback falls between the last negative and the first positive year.
    const years = base.result.scenarios.mid.simplePaybackYears!
    expect(projection[Math.floor(years)].netCashFlowRm!).toBeLessThan(0)
    expect(projection[Math.ceil(years)].netCashFlowRm!).toBeGreaterThanOrEqual(0)
  })

  it('takes the inverter cost out of net cash flow only, and the rebate off the cost', () => {
    const { supplement } = runEngine(
      { ...input, includeRebate: true, finance: { inverterReplacementCostRm: 4000, tariffEscalationPctPerYear: 2 } },
      solar,
    )
    expect(supplement.initialCostRm).toBe(17000)
    const [p11, p12] = supplement.projection.slice(11, 13)
    const saved = p12.grossSavingsRm! - p11.grossSavingsRm!
    expect(p12.netCashFlowRm! - p11.netCashFlowRm!).toBeCloseTo(saved - 4000, 6)
    expect(supplement.limitations[0]).toMatch(/^One inverter replacement is included\..*entered.*RM4000/)
    expect(supplement.effectiveDates.join(' ')).toMatch(/SuRIA Home.*2026-12-31/)
  })

  it('matches the quoted inverter at the same panel size, including its rebate and replacement', () => {
    const { result } = runEngine({ ...input, inverterKwac: 3, includeRebate: true,
      finance: { horizonYears: 1, inverterReplacementYear: 1 } }, solar)
    expect(result.sizeSweep.find(p => p.kwp === 5)).toMatchObject({
      npvRm: result.scenarios.mid.npvRm, year1SavingsRm: result.scenarios.mid.year1SavingsRm,
      simplePaybackYears: result.scenarios.mid.simplePaybackYears,
    })
  })

  it.each([
    [{ inverterReplacementYear: 1, inverterReplacementCostRm: 0 }, /^One inverter replacement is included\..*entered.*RM0/],
    [{ inverterReplacementYear: 2 }, /after the years covered/],
    [{ inverterReplacementYear: 2, inverterReplacementCostRm: 4000 }, /after the years covered/],
  ] as const)('takes no money out for %j in a one-year projection', (finance, message) => {
    const { supplement } = runEngine({ ...input, finance: { horizonYears: 1, ...finance } }, solar)
    expect(supplement.limitations[0]).toMatch(message)
    const year = supplement.projection[1]
    expect(year.netCashFlowRm).toBeCloseTo(year.grossSavingsRm! - 20000, 6)
  })

  it('works with the dashboard adapter', () => {
    const view = adaptSimResult(base.result, base.supplement)
    expect(view.source).toBe('engine')
    expect(view.annualSavingsRm).toBe(base.result.scenarios.mid.year1SavingsRm)
    expect(view.payback.status).toBe('reached')
    expect(view.projection).toHaveLength(26)
    expect(view.energy.exportedKwh).not.toBeNull()
    expect(view.warnings.every((w) => w.startsWith('Pending verification'))).toBe(true)
  })

  it('gives no warning for a modest quote and several for a pushy one', () => {
    const small = { ...input, systemKwp: 2, systemPriceRm: 8000 }
    const modest = { annualYieldKwh: 2700, monthlySavingsRm: 110, paybackYears: 6, exportValueAssumedRmPerKwh: 0.12 }
    expect(runEngine({ ...small, quoteClaims: modest }, solar).result.flags).toEqual([])

    // Oversized quote, every claim optimistic, rebate taken off the price.
    const pushy = runEngine(
      {
        ...input, systemKwp: 10, systemPriceRm: 40000, phase: 'three', includeRebate: true,
        quoteClaims: {
          annualYieldKwh: 16000, monthlySavingsRm: 500, paybackYears: 4, rebateRm: 5000,
          rebateDeductedFromPrice: true, exportValueAssumedRmPerKwh: 0.4443,
        },
      },
      solar,
    ).result.flags
    expect(pushy.map((f) => [f.severity, f.id])).toEqual([
      ['critical', 'savings_assume_full_offset'],
      ['critical', 'system_larger_than_optimal'],
      ['critical', 'rebate_counted_wrongly'],
      ['warning', 'yield_above_sanity_range'],
      ['warning', 'payback_shorter_than_optimistic'],
    ])
    for (const f of pushy) expect(`${f.explanation} ${f.questionForInstaller}`).not.toMatch(/NaN|undefined|null|Infinity/)
  })

  it('every assumption has a source and a unique id', () => {
    const { assumptions } = base.result
    for (const a of assumptions) expect(a.source).toBeTruthy()
    expect(new Set(assumptions.map((a) => a.id)).size).toBe(assumptions.length)
  })

  it('lists only pending constants that matter to this home', () => {
    const ids = (r: typeof base) => r.result.unverifiedConstants.map((c) => c.id)
    expect(ids(base)).not.toContain('atap.exportCreditRateAbove1500')
    expect(ids(base)).not.toContain('atap.temporaryThresholdApplies')
    expect(ids(base)).toContain('tariff.minimumMonthlyCharge')
    const big = runEngine({ ...input, phase: 'three', monthlyKwh: new Array<number>(12).fill(4000) }, solar)
    expect(ids(big)).toContain('atap.exportCreditRateAbove1500')
    expect(big.result.scenarios.mid.npvRm).toBeNull()
    expect(big.supplement.projection[25]).toEqual({ year: 25, grossSavingsRm: null, netCashFlowRm: null })
  })

  it.each([
    [{ lat: 5.4 }, /location/],
    [{ tiltDeg: 30 }, /roof/],
    [{ azimuthDeg: 0 }, /roof/],
    [{ systemKwp: 0 }, /systemKwp/],
    [{ systemPriceRm: -1 }, /price/],
    [{ lat: NaN }, /location/],
  ])('rejects bad input %j', (bad, message) => {
    expect(() => runEngine({ ...input, ...bad }, solar)).toThrow(message)
  })
})
