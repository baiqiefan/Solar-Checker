import { describe, expect, it } from 'vitest'
import { emptyCalculatorForm } from '../../src/lib/calculatorForm'
import { getDemoResults, loadAnalysis } from '../../src/lib/mockSolarAdapter'
import { adaptSimResult, formatMoney, formatNumber, formatPayback } from '../../src/lib/solarAnalysis'
import type { MonthRow, ScenarioResult, SimResult } from '../../src/lib/types'

function engineResponse(): SimResult {
  const months: MonthRow[] = Array.from({ length: 12 }, (_, i) => ({
    month: i + 1, loadKwh: 550, generationKwh: 600, selfConsumedKwh: 350, exportedKwh: 250, importedKwh: 200,
    billBeforeRm: 320, billAfterRm: 140, savingsRm: 180,
  }))
  const mid: ScenarioResult = {
    scenario: 'mid', months, selfConsumptionRatio: 350 / 600, year1SavingsRm: 2160,
    simplePaybackYears: 8, discountedPaybackYears: null, npvRm: null, irrPct: null,
  }
  return {
    isMock: false,
    input: { lat: 0, lon: 0, tiltDeg: 0, azimuthDeg: 0, systemKwp: 6, phase: 'single',
      monthlyKwh: months.map(row => row.loadKwh), occupancy: 'out_weekdays', airconNightHours: 0,
      systemPriceRm: 17280, includeRebate: false, finance: { horizonYears: 25 } },
    solar: { source: 'PVGIS-ERA5', weatherYear: 2023, annualKwhPerKwp: 1200, annualGenerationKwh: 7200 },
    headline: 'mid',
    scenarios: { low: { ...mid, scenario: 'low', year1SavingsRm: 1800 }, mid, high: { ...mid, scenario: 'high', year1SavingsRm: 2400 } },
    sizeSweep: [], bestSizeKwp: null, flags: [], unverifiedConstants: [], assumptions: [],
  }
}

describe('dashboard example', () => {
  it('keeps household inputs separate and its monthly and annual figures consistent', async () => {
    const demo = getDemoResults(emptyCalculatorForm)
    expect(await loadAnalysis({ ...emptyCalculatorForm, monthlyBillMyr: '1200', quotedPriceMyr: '31000' })).toEqual(demo)
    expect(demo.source).toBe('demo')
    expect(demo.monthlyBillBeforeRm! - demo.monthlyBillAfterRm!).toBe(demo.monthlySavingsRm)
    expect(demo.annualSavingsRm).toBe(demo.monthlySavingsRm! * 12)
    expect(demo.billReductionPct).toBe(demo.monthlySavingsRm! / demo.monthlyBillBeforeRm! * 100)
    expect(demo.energy.selfConsumedKwh! + demo.energy.exportedKwh!).toBe(demo.energy.generationKwh)
  })

  it('supplies exact checkpoints for each horizon and for simple payback', () => {
    const demo = getDemoResults(emptyCalculatorForm)
    expect(demo.projection.map(row => row.year)).toEqual([0, 5, 8, 10, 20, 25])
    for (const point of demo.projection) {
      expect(point.netCashFlowRm).toBe(point.grossSavingsRm! - demo.initialCostRm!)
    }
    expect(demo.payback).toEqual({ status: 'reached', years: demo.projection.find(p => p.netCashFlowRm === 0)?.year })
  })
})

describe('shared SimResult adapter', () => {
  it('reads the headline scenario and attaches only supplied projection and source metadata', () => {
    const result = engineResponse()
    result.assumptions = [{ id: 'test', label: 'Roof tilt', value: 12, unit: 'degrees', source: 'Fixture' }]
    const bare = adaptSimResult(result)
    expect(bare).toMatchObject({
      source: 'engine', annualSavingsRm: 2160, annualSavingsRangeRm: { low: 1800, high: 2400 },
      monthlyBillBeforeRm: 320, monthlyBillAfterRm: 140, monthlySavingsRm: 180,
      billReductionPct: 56.25, modeledYears: 25, projection: [], initialCostRm: 17280,
      energy: { generationKwh: 7200, selfConsumedKwh: 4200, exportedKwh: 3000, importedKwh: 2400 },
      assumptions: [{ label: 'Roof tilt', value: '12 degrees' }], sources: ['Fixture', 'PVGIS-ERA5 · weather year 2023'],
    })
    const points = [{ year: 0, grossSavingsRm: 0, netCashFlowRm: -17280 }, { year: 5, grossSavingsRm: null, netCashFlowRm: null }]
    const supplemented = adaptSimResult(result, { projection: points, effectiveDates: ['Supplied effective date'] })
    expect(supplemented.projection).toEqual(points)
    expect(supplemented.effectiveDates).toEqual(['Supplied effective date'])
    result.scenarios.low.year1SavingsRm = null
    expect(adaptSimResult(result).annualSavingsRangeRm).toBeUndefined()
  })

  it('preserves mock provenance, pending constants, and unknown rebate costs', () => {
    const result = engineResponse()
    result.solar.source = 'mock'
    result.input.includeRebate = true
    result.unverifiedConstants = [{ id: 'test', label: 'Test constant', source: 'Pending' }]
    expect(adaptSimResult(result)).toMatchObject({ source: 'demo', initialCostRm: null, warnings: ['Pending verification: Test constant'] })
    result.solar.source = 'PVGIS-ERA5'
    result.isMock = true
    expect(adaptSimResult(result, { initialCostRm: 15000 })).toMatchObject({ source: 'demo', initialCostRm: 15000 })
  })

  it('preserves zero and losses, handling an undefined percentage for a zero bill', () => {
    const result = engineResponse()
    for (const row of result.scenarios.mid.months) {
      row.billBeforeRm = 0
      row.billAfterRm = 3
      row.savingsRm = -3
    }
    result.scenarios.mid.year1SavingsRm = -36
    result.scenarios.mid.simplePaybackYears = null
    expect(adaptSimResult(result)).toMatchObject({
      monthlyBillBeforeRm: 0, monthlyBillAfterRm: 3, monthlySavingsRm: -3,
      annualSavingsRm: -36, billReductionPct: null, payback: { status: 'not-reached' },
    })
    for (const row of result.scenarios.mid.months) { row.savingsRm = 0; row.billAfterRm = 0 }
    result.scenarios.mid.year1SavingsRm = 0
    expect(adaptSimResult(result)).toMatchObject({ monthlySavingsRm: 0, annualSavingsRm: 0 })
  })

  it('distinguishes missing inputs and an unresolved model from an actual unrecovered investment', () => {
    const result = engineResponse()
    result.scenarios.mid.simplePaybackYears = null
    result.scenarios.mid.months[0].billAfterRm = null
    result.scenarios.mid.months[0].savingsRm = null
    result.scenarios.mid.year1SavingsRm = null
    expect(adaptSimResult(result)).toMatchObject({ monthlyBillAfterRm: null, monthlySavingsRm: null, payback: { status: 'unavailable' } })
    result.scenarios.mid.year1SavingsRm = 2160
    result.input.finance = {}
    expect(adaptSimResult(result).payback.status).toBe('unavailable')
    result.unverifiedConstants = [{ id: 'test', label: 'Test constant', source: 'Pending' }]
    expect(adaptSimResult(result, { modeledYears: 25 }).payback.status).toBe('unavailable')
    result.scenarios.mid.months[0].billAfterRm = 140
    result.scenarios.mid.months[0].savingsRm = 180
    expect(adaptSimResult(result, { modeledYears: 25 }).payback.status).toBe('not-reached')
  })

  it('withholds incomplete or contradictory series', () => {
    const result = engineResponse()
    const points = [{ year: 5, grossSavingsRm: 100, netCashFlowRm: -50 }]
    result.scenarios.mid.months[0].selfConsumedKwh = 500
    const inconsistent = adaptSimResult(result, { projection: points })
    expect(inconsistent.projection).toEqual([])
    expect(inconsistent.energy).toMatchObject({ generationKwh: 7200, selfConsumedKwh: null, exportedKwh: null, importedKwh: 2400 })
    expect(inconsistent.warnings).toHaveLength(2)
    result.scenarios.mid.months[0].month = 2
    expect(adaptSimResult(result)).toMatchObject({ monthlySavingsRm: null, monthlyBillBeforeRm: null, monthlyBillAfterRm: null })
  })
})

describe('result formatting', () => {
  it('keeps zero, signed amounts and unknown values distinct', () => {
    expect(formatMoney(0)).toBe('RM 0')
    expect(formatMoney(-1200.5)).toBe('RM -1,200.5')
    expect(formatMoney(null)).toBe('Unavailable')
    expect(formatNumber(Infinity)).toBe('Unavailable')
    expect(formatPayback({ status: 'not-reached' })).toBe('No payback within the modeled period')
    expect(formatPayback({ status: 'reached', years: -1 })).toBe('Unavailable')
    expect(formatPayback({ status: 'reached', years: 0 })).toBe('0 years')
  })
})
