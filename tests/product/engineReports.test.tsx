import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { emptyCalculatorForm, type CalculatorFormValues } from '../../src/lib/calculatorForm'
import { newQuoteSession, quoteEstimate, quoteMatch, reuseCalculator } from '../../src/lib/quoteSession'
import { createRealAnalysisProvider } from '../../src/lib/realSolarAdapter'
import { DEMO_LABEL, formatMoney, formatNumber } from '../../src/lib/solarAnalysis'
import type { SimInput, SimResult } from '../../src/lib/types'
import QuoteReportPage from '../../src/pages/QuoteReportPage'
import { AnalysisView } from '../../src/pages/ResultsPage'

interface EngineForComparison {
  runEngine(input: SimInput, weather: unknown): {
    result: SimResult
    supplement: { projection: { netCashFlowRm: number | null }[] }
  }
}

const engineModules = import.meta.glob<EngineForComparison>('../../src/engine/run.ts')
const weatherFiles = import.meta.glob('../fixtures/solar-kl.json', { import: 'default' })
const loadEngine = engineModules['../../src/engine/run.ts']
const noAction = () => {}

// The product-only branch lacks Dev A's engine and its committed weather fixture.
// On an integrated checkout this exercises the real provider and both rendered reports.
it.skipIf(!loadEngine)('renders the combined engine’s amounts in the dashboard, charts and matching quotation', async () => {
  const weather = await weatherFiles['../fixtures/solar-kl.json']()
  const { runEngine } = await loadEngine()
  const input: SimInput = {
    lat: 3.14, lon: 101.69, tiltDeg: 10, azimuthDeg: 180,
    monthlyKwh: Array<number>(12).fill(700), occupancy: 'out_weekdays', airconNightHours: 6,
    phase: 'single', systemKwp: 5, inverterKwac: 5, systemPriceRm: 20000, includeRebate: false,
    quoteClaims: { monthlySavingsRm: 300, paybackYears: 6 },
  }
  const expected = runEngine(input, weather)
  const mid = expected.result.scenarios.mid
  expect(mid.year1SavingsRm).toBeTypeOf('number')
  expect(mid.simplePaybackYears).toBeTypeOf('number')
  const values: CalculatorFormValues = {
    ...emptyCalculatorForm, location: 'Kuala Lumpur', latitude: '3.14', longitude: '101.69',
    tiltDeg: '10', azimuthDeg: '180', monthlyKwh: input.monthlyKwh.map(String),
    monthlyBillMyr: '310', daytimeUsage: 'low', phase: 'single', airconNightHours: '6',
    inverterKwac: '5', includeRebate: 'no', quotedSystemSizeKwp: '5', quotedPriceMyr: '20,000',
    claimedMonthlySavingsMyr: '300', claimedPaybackYears: '6',
  }
  const provider = createRealAnalysisProvider({ origin: 'https://solar.test', fetcher: async () => Response.json(weather) })
  const analysis = await provider(values)
  expect(analysis?.source).toBe('engine')
  if (!analysis) throw new Error('The fixture must return a household estimate')
  const state = { status: 'ready' as const, analysis }
  const dashboard = renderToStaticMarkup(<AnalysisView values={values} state={state} onRetry={noAction}
    onReview={noAction} onStartNew={noAction} />)
  const quote = newQuoteSession()
  Object.assign(quote.values, { installerName: 'Test installer', batteryIncluded: 'no', annualGenerationKwh: '7200' })
  const submitted = { values, submitted: true, step: 4 }
  const linked = reuseCalculator(quote, submitted)
  const estimate = quoteEstimate(quoteMatch(linked, submitted), state, false)
  const report = renderToStaticMarkup(<QuoteReportPage values={linked.values} estimate={estimate}
    monthlyBillRm={310} onEdit={noAction} onCalculate={noAction} onClear={noAction} />)
  const before = mid.months.reduce((sum, row) => sum + row.billBeforeRm!, 0) / 12
  const after = mid.months.reduce((sum, row) => sum + row.billAfterRm!, 0) / 12
  const savings = formatMoney(mid.year1SavingsRm! / 12)
  for (const value of [formatMoney(before), formatMoney(after), formatMoney(expected.supplement.projection.at(-1)!.netCashFlowRm)]) {
    expect(dashboard).toContain(value)
  }
  for (const value of [savings, formatMoney(mid.year1SavingsRm), formatNumber(mid.simplePaybackYears!) + ' years',
    formatNumber(expected.result.solar.annualGenerationKwh)]) {
    expect(dashboard).toContain(value)
    expect(report).toContain(value)
  }
  expect(dashboard).not.toContain(DEMO_LABEL)
  expect(report).not.toContain(DEMO_LABEL)
  const mismatched = { ...linked, values: { ...linked.values, systemKwp: '7.5' } }
  const stale = quoteEstimate(quoteMatch(mismatched, submitted), state, false)
  expect(stale).toEqual({ status: 'outdated' })
}, 30000)
