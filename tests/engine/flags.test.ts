import { describe, expect, it } from 'vitest'
import { quoteFlags, type FlagContext } from '../../src/engine/quote/flags.js'
import type { QuoteClaims, Scenario, ScenarioResult, SizeSweepPoint } from '../../src/lib/types.js'

function scenario(name: Scenario): ScenarioResult {
  return {
    scenario: name, selfConsumptionRatio: 0.5, year1SavingsRm: 2400, simplePaybackYears: 10,
    discountedPaybackYears: null, npvRm: 1000, irrPct: null,
    months: Array.from({ length: 12 }, (_, i) => ({
      month: i + 1, loadKwh: 900, generationKwh: 200, selfConsumedKwh: 100,
      importedKwh: 800, exportedKwh: 100, billBeforeRm: null, billAfterRm: null, savingsRm: null,
    })),
  }
}

function context(quoteClaims?: QuoteClaims): FlagContext {
  return {
    input: {
      lat: 3.1, lon: 101.7, tiltDeg: 10, azimuthDeg: 180, systemKwp: 4, phase: 'single',
      monthlyKwh: Array(12).fill(900), occupancy: 'home_all_day', airconNightHours: 6,
      systemPriceRm: 20000, includeRebate: false, quoteClaims,
    },
    scenarios: { low: scenario('low'), mid: scenario('mid'), high: scenario('high') },
    sizeSweep: [], bestSizeKwp: null,
  }
}

const point = (kwp: number, npvRm: number | null): SizeSweepPoint =>
  ({ kwp, npvRm, priceRm: 4000 + kwp * 4000, simplePaybackYears: null, year1SavingsRm: null })

describe('quote warnings', () => {
  it.each([undefined, null, NaN, Infinity, -Infinity, -1])('ignores unusable claims (%s)', value => {
    // Extracted data can contain null despite the optional numeric fields in QuoteClaims.
    const raw = Object.fromEntries(['annualYieldKwh', 'monthlySavingsRm', 'paybackYears',
      'exportValueAssumedRmPerKwh', 'rebateRm', 'rebateDeductedFromPrice'].map(key => [key, value]))
    expect(quoteFlags(context(raw))).toEqual([])
    expect(quoteFlags(context())).toEqual([])
  })

  it('compares generation per kWp strictly above the guide', () => {
    for (const annualYieldKwh of [5999.99, 6000]) expect(quoteFlags(context({ annualYieldKwh }))).toEqual([])
    const ctx = context({ annualYieldKwh: 6000.01 })
    expect(quoteFlags(ctx)[0]).toMatchObject({ id: 'yield_above_sanity_range', severity: 'warning' })
    ctx.input.systemKwp = 0
    expect(quoteFlags(ctx)).toEqual([])
  })

  it('compares annualised savings with the optimistic case and leaves the cause open', () => {
    const ctx = context({ monthlySavingsRm: 210.01 })
    ctx.scenarios.mid.year1SavingsRm = 100
    expect(quoteFlags(ctx)[0]).toMatchObject({
      severity: 'warning', id: 'savings_assume_full_offset',
      explanation: expect.stringMatching(/RM210.01.*RM2,520.12.*RM2,400.*may assume every exported kWh/i),
    })
    for (const monthlySavingsRm of [209.99, 210]) {
      ctx.input.quoteClaims = { monthlySavingsRm }
      expect(quoteFlags(ctx)).toEqual([])
    }
    ctx.input.quoteClaims = { monthlySavingsRm: 211 }
    ctx.scenarios.high.year1SavingsRm = null
    expect(quoteFlags(ctx)).toEqual([])
  })

  it('compares the stated RM export rate with the credit in sen only for a full year in the lower tier', () => {
    const ctx = context()
    ctx.scenarios.mid.months[11].importedKwh = 1500
    ctx.scenarios.high.months[0].importedKwh = 1600
    for (const rate of [0.27029, 0.2703]) {
      ctx.input.quoteClaims = { exportValueAssumedRmPerKwh: rate }
      expect(quoteFlags(ctx)).toEqual([])
    }
    ctx.input.quoteClaims = { exportValueAssumedRmPerKwh: 0.27031 }
    expect(quoteFlags(ctx)[0]).toMatchObject({ severity: 'critical',
      explanation: expect.stringMatching(/RM0\.27031.*RM0\.2703 .*efficiency rebate.*taken back/i) })
    ctx.scenarios.mid.months[11].importedKwh = 1500.01
    expect(quoteFlags(ctx)).toEqual([])
    ctx.input.quoteClaims.monthlySavingsRm = 220
    expect(quoteFlags(ctx).map(f => f.severity)).toEqual(['warning'])
    ctx.scenarios.mid.months.pop()
    delete ctx.input.quoteClaims.monthlySavingsRm
    expect(quoteFlags(ctx)).toEqual([])
  })

  it('uses the optimistic payback with a strict five percent margin', () => {
    for (const paybackYears of [9.5, 9.51]) expect(quoteFlags(context({ paybackYears }))).toEqual([])
    const ctx = context({ paybackYears: 9.49 })
    ctx.scenarios.mid.simplePaybackYears = 8
    expect(quoteFlags(ctx)[0]).toMatchObject({ id: 'payback_shorter_than_optimistic', severity: 'warning',
      explanation: expect.stringMatching(/9\.5 years.*10\.0 years/) })
    ctx.scenarios.high.year1SavingsRm = null
    expect(quoteFlags(ctx)).toEqual([])
  })

  it('reports no payback within the configured horizon only when first-year savings are known', () => {
    const ctx = context({ paybackYears: 4 })
    ctx.scenarios.high.simplePaybackYears = null
    ctx.scenarios.high.year1SavingsRm = 0
    ctx.input.finance = { horizonYears: 18 }
    expect(quoteFlags(ctx)[0].explanation).toMatch(/4\.0 years.*not paid back within the 18-year horizon/i)
    // A later year is unknown: payback cannot be worked out, so nothing can be said.
    ctx.scenarios.high.npvRm = null
    expect(quoteFlags(ctx)).toEqual([])
    ctx.scenarios.high.npvRm = 1000
    ctx.scenarios.high.year1SavingsRm = null
    expect(quoteFlags(ctx)).toEqual([])
  })

  it('requires a full extra kWp and a strictly better NPV at the named best size', () => {
    const ctx = context()
    ctx.bestSizeKwp = 3
    ctx.sizeSweep = [point(2, 500), point(3, 1000.01)]
    ctx.input.systemKwp = 3.99
    expect(quoteFlags(ctx)).toEqual([])
    ctx.input.systemKwp = 4
    expect(quoteFlags(ctx)[0]).toMatchObject({ id: 'system_larger_than_optimal', severity: 'warning',
      explanation: expect.stringMatching(/using your quote.*estimate.*3 kWp.*cost RM16,000.*RM1,000\.01/i) })
    for (const bestNpv of [1000, 999.99, null]) {
      ctx.sizeSweep = [point(3, bestNpv)]
      expect(quoteFlags(ctx)).toEqual([])
    }
    ctx.sizeSweep = [point(3, 1200)]
    for (const best of [null, 2]) {
      ctx.bestSizeKwp = best
      expect(quoteFlags(ctx)).toEqual([])
    }
    ctx.bestSizeKwp = 3
    ctx.scenarios.mid.npvRm = null
    expect(quoteFlags(ctx)).toEqual([])
  })

  it('distinguishes a negative quoted NPV from a negative best NPV', () => {
    const ctx = context()
    ctx.bestSizeKwp = 3
    ctx.sizeSweep = [point(3, 0.01)]
    ctx.scenarios.mid.npvRm = 0
    expect(quoteFlags(ctx)[0].severity).toBe('warning')
    ctx.scenarios.mid.npvRm = -0.02
    ctx.sizeSweep = [point(3, 0)]
    expect(quoteFlags(ctx)[0]).toMatchObject({ severity: 'critical', questionForInstaller: expect.stringContaining('3 kWp') })
    ctx.sizeSweep = [point(3, -0.01)]
    const [flag] = quoteFlags(ctx)
    expect(flag.explanation).toContain('-RM0.02')
    expect(flag.explanation).toMatch(/using your quote.*estimate.*3 kWp.*cost RM16,000.*-RM0\.01/i)
    expect(flag.explanation).toMatch(/at these estimated prices, no tested size pays for itself in today's money/i)
    expect(flag.questionForInstaller).not.toContain('3 kWp')
  })

  it('allows RM1 above the inverter-based rebate, and nothing above the household cap', () => {
    const ctx = context()
    ctx.input.inverterKwac = 2
    for (const rebateRm of [1200.99, 1201]) {
      ctx.input.quoteClaims = { rebateRm }
      expect(quoteFlags(ctx)).toEqual([])
    }
    ctx.input.quoteClaims = { rebateRm: 1201.01 }
    expect(quoteFlags(ctx)[0].explanation).toMatch(/RM1,201.01.*RM1,200/)
    for (const inverter of [undefined, 5]) {
      ctx.input.inverterKwac = inverter
      ctx.input.quoteClaims = { rebateRm: 3000 }
      expect(quoteFlags(ctx)).toEqual([])
      ctx.input.quoteClaims = { rebateRm: 3000.01 }
      expect(quoteFlags(ctx)[0]).toMatchObject({ id: 'rebate_counted_wrongly', severity: 'warning' })
    }
  })

  it('explains an upfront deduction and gives an excessive amount or double deduction priority', () => {
    const ctx = context({ rebateDeductedFromPrice: true })
    expect(quoteFlags(ctx)[0]).toMatchObject({ severity: 'warning',
      explanation: expect.stringMatching(/RM20,000.*homeowner.*after commissioning.*not guaranteed.*funds.*2026-12-31/i) })
    ctx.input.quoteClaims = { rebateDeductedFromPrice: true, rebateRm: 3001 }
    expect(quoteFlags(ctx).map(f => f.title)).toEqual(['High rebate estimate'])
    ctx.input.includeRebate = true
    expect(quoteFlags(ctx).map(f => f.severity)).toEqual(['critical'])
    ctx.input.quoteClaims = { rebateDeductedFromPrice: false }
    expect(quoteFlags(ctx)).toEqual([])
  })

  it.each([['single', 5], ['three', 15]] as const)('uses the %s-phase limit for the inverter', (phase, limit) => {
    const ctx = context()
    ctx.input.phase = phase
    ctx.input.systemKwp = limit
    expect(quoteFlags(ctx)).toEqual([])
    ctx.input.systemKwp = limit + 0.01
    expect(quoteFlags(ctx)[0]).toMatchObject({ severity: 'info', questionForInstaller: expect.stringMatching(/inverter.*kW/i) })
    ctx.input.inverterKwac = limit
    expect(quoteFlags(ctx)).toEqual([])
    ctx.input.inverterKwac = limit + 0.01
    expect(quoteFlags(ctx)[0]).toMatchObject({ id: 'exceeds_phase_limit', severity: 'warning',
      explanation: expect.stringContaining('connection check (CCC)') })
  })

  it('returns each ID once, highest severity first and in rule order within a severity', () => {
    const ctx = context({ annualYieldKwh: 12000, monthlySavingsRm: 500, exportValueAssumedRmPerKwh: 0.5,
      paybackYears: 1, rebateDeductedFromPrice: true, rebateRm: 4000 })
    ctx.input.systemKwp = 6
    ctx.input.includeRebate = true
    ctx.bestSizeKwp = 3
    ctx.sizeSweep = [point(3, 2000)]
    expect(quoteFlags(ctx).map(f => [f.severity, f.id])).toEqual([
      ['critical', 'savings_assume_full_offset'], ['critical', 'rebate_counted_wrongly'],
      ['warning', 'yield_above_sanity_range'], ['warning', 'payback_shorter_than_optimistic'],
      ['warning', 'system_larger_than_optimal'], ['info', 'exceeds_phase_limit'],
    ])
  })
})
