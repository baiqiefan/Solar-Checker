import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { BearingSelector, compassReading, TiltSelector, tiltReading } from '../../src/components/RoofInputs'
import ClaimCheck from '../../src/components/ClaimCheck'
import { InputAssumptions } from '../../src/components/InputProvenance'
import { supportsCalculatorLocation, validateCalculatorStep } from '../../src/lib/calculatorForm'
import { createCalculatorSession, restoreCalculatorSession } from '../../src/lib/calculatorSession'
import { checkClaimPayback, paybackEvidence } from '../../src/lib/claimPayback'
import { buildBillPatch } from '../../src/lib/documentMapping'
import { PreferencesProvider, translator, type Language } from '../../src/lib/i18n'
import { matchedTown, searchTowns, townCoordinates, towns } from '../../src/lib/malaysiaTowns'
import { mapCalculatorInput } from '../../src/lib/mapCalculatorInput'
import { calculatorForQuote, newQuoteSession, quoteMatch, readQuoteSession, reuseCalculator, saveQuoteSession } from '../../src/lib/quoteSession'
import { changeMonth, createExampleHousehold, fillMissingMonths, hasCalculatorInputs, monthSource, undoAverageFill, usageSummary } from '../../src/lib/smartInputs'
import CalculatorPage from '../../src/pages/CalculatorPage'
import QuoteReportPage from '../../src/pages/QuoteReportPage'
import { AnalysisView } from '../../src/pages/ResultsPage'

const blank = () => createCalculatorSession().values
const noop = () => {}
const en = translator('en')
afterEach(() => vi.unstubAllGlobals())

describe('Malaysian town coordinates', () => {
  it('indexes the supported towns with traceable, distinct records', () => {
    expect(new Set(towns.map(town => town.id)).size).toBe(towns.length)
    expect(towns.filter(town => supportsCalculatorLocation(town.state))).toHaveLength(27)
    for (const town of towns) expect(matchedTown(townCoordinates(town))).toBe(town)
  })

  it('searches by a localised city or state and accepts manually edited coordinates', () => {
    const [raub] = searchTowns('劳勿', translator('zh'))
    expect(raub).toMatchObject({ id: 1732663, name: 'Raub', state: 'Pahang' })
    expect(searchTowns('彭亨', translator('zh'))).toHaveLength(4)
    expect(searchTowns('pulau pinang', translator('ms')).map(place => place.name)).toEqual(['George Town', 'Butterworth'])
    const coordinates = townCoordinates(raub)
    expect(coordinates).toEqual({ location: 'Pahang', latitude: '3.79', longitude: '101.857' })
    const edited = { ...createExampleHousehold(), ...coordinates, latitude: '3.8' }
    expect(matchedTown(edited)).toBeUndefined()
    expect(mapCalculatorInput(edited)).toMatchObject({ lat: 3.8, lon: 101.857 })
    expect(buildBillPatch({ ...edited, ...coordinates }, { location: 'Johor' })).toEqual({ location: 'Johor', latitude: '', longitude: '' })
  })

  it.each(['Kota Kinabalu', 'Kuching', 'Labuan'])('keeps %s outside the calculation model', name => {
    const [town] = searchTowns(name, en)
    const values = { ...createExampleHousehold(), ...townCoordinates(town) }
    expect(validateCalculatorStep(1, values).location).toContain('Peninsular')
    expect(() => mapCalculatorInput(values)).toThrow()
  })
})

describe('monthly input provenance', () => {
  it('never turns a price, a missing reading or an invalid number into bill consumption', () => {
    const values = { ...blank(), monthlyBillMyr: '680' }
    expect(fillMissingMonths(values)).toBe(values)
    const invalid = changeMonth(values, 1, '1,25')
    expect(usageSummary(invalid)).toMatchObject({ average: null, actual: 0, missing: 11, invalid: 1 })
    expect(fillMissingMonths(invalid)).toBe(invalid)
    expect(() => mapCalculatorInput(values)).toThrow()
  })

  it('averages only valid actual bills including zero and preserves every nonblank entry', () => {
    const values = changeMonth(changeMonth(changeMonth(blank(), 0, '0'), 1, '1,000'), 2, '2.25')
    const invalid = changeMonth(values, 3, '-8')
    const result = fillMissingMonths(invalid)
    expect(result.monthlyKwh.slice(0, 5)).toEqual(['0', '1,000', '2.25', '-8', '334.08'])
    expect(usageSummary(result)).toMatchObject({ actual: 3, estimated: 8, invalid: 1, missing: 0, average: 334.08 })
    expect(fillMissingMonths(result)).toBe(result)
    expect(invalid.monthlyKwh[4]).toBe('')
  })

  it('undoes untouched estimates while keeping edited estimates and confirmed bills', () => {
    let values = fillMissingMonths(changeMonth(changeMonth(blank(), 0, '600'), 1, '760'))
    values = changeMonth(values, 2, '800')
    values = changeMonth(values, 3, '680', true)
    const undone = undoAverageFill(values)
    expect(undone.monthlyKwh.slice(0, 5)).toEqual(['600', '760', '800', '680', ''])
    expect(monthSource(undone, 2)).toBe('estimate')
    expect(usageSummary(undone)).toMatchObject({ actual: 3, estimated: 1, missing: 8, average: 680 })
    expect(usageSummary(fillMissingMonths(undone))).toMatchObject({ actual: 3, estimated: 9, missing: 0 })
  })

  it('accepts a reviewed bill as evidence even when the old estimate had the same number', () => {
    const values = fillMissingMonths(changeMonth(blank(), 0, '680'))
    const patch = buildBillPatch(values, { currentKwh: '680', billingMonth: '2026-02', periodStart: '2026-02-01', periodEnd: '2026-02-28' })
    const confirmed = { ...values, ...patch }
    expect(monthSource(confirmed, 1)).toBe('bill')
    expect(usageSummary(confirmed)).toMatchObject({ actual: 2, estimated: 10 })
    expect(undoAverageFill(confirmed).monthlyKwh[1]).toBe('680')
  })
})

describe('roof and supply controls', () => {
  it('renders all eight selectable compass directions with north at zero, plus arbitrary bearings', () => {
    const values = createExampleHousehold()
    for (let i = 0; i < 8; i++) expect(compassReading(String(i * 45))).toEqual({ angle: i * 45, nearest: i, exact: true })
    expect(compassReading('359.9')).toEqual({ angle: 359.9, nearest: 0, exact: false })
    for (const value of ['360', '-1', '']) expect(compassReading(value)).toBeNull()
    const markup = renderToStaticMarkup(<BearingSelector values={{ ...values, azimuthDeg: '92.2' }} errors={{}} onChange={noop} />)
    expect(markup.match(/data-point="/g)).toHaveLength(8)
    expect(markup).toContain('data-bearing="92.2"')
    expect(markup).toContain('nearest East')
  })

  it('keeps the numeric tilt, slider and SVG at the same angle throughout the supported range', () => {
    for (const text of ['0', '15.75', '90']) {
      expect(tiltReading(text)).toBe(Number(text))
      const markup = renderToStaticMarkup(<TiltSelector values={{ ...blank(), tiltDeg: text }} errors={{}} onChange={noop} />)
      expect(markup).toContain('data-tilt="' + text + '"')
      expect(markup).toMatch(new RegExp('type="range"[^>]*value="' + text + '"'))
    }
    for (const value of ['-1', '91', '']) expect(tiltReading(value)).toBeNull()
  })

  it('requires a confirmed or explicitly assumed supply and retains its source outside the engine', () => {
    const values = createExampleHousehold()
    expect(() => mapCalculatorInput({ ...values, phase: 'unknown' })).toThrow()
    const markup = renderToStaticMarkup(<InputAssumptions values={values} />)
    expect(markup).toContain('Assumed supply: Single-phase')
    const input = mapCalculatorInput({ ...values, phase: 'three' })
    expect(input.phase).toBe('three')
    expect(input).not.toHaveProperty('provenance')
  })
})

describe('editable example and linked reports', () => {
  it('supplies the documented 680 kWh Raub profile, including the additional occupancy assumption', () => {
    const values = createExampleHousehold()
    const input = mapCalculatorInput(values)
    expect(input).toMatchObject({ lat: 3.79, lon: 101.857, systemKwp: 5, systemPriceRm: 18000, inverterKwac: 5,
      tiltDeg: 15, azimuthDeg: 180, phase: 'single', occupancy: 'out_weekdays', airconNightHours: 8, includeRebate: false,
      quoteClaims: { monthlySavingsRm: 300, paybackYears: 5 } })
    expect(input.monthlyKwh.reduce((sum, value) => sum + value, 0) / 12).toBe(680)
    expect(usageSummary(values)).toMatchObject({ actual: 0, estimated: 0, synthetic: 12, average: null })
    expect(hasCalculatorInputs(blank())).toBe(false)
    expect(hasCalculatorInputs({ ...blank(), monthlyBillMyr: '0' })).toBe(true)
    expect(createExampleHousehold().monthlyKwh).not.toBe(values.monthlyKwh)
  })

  it('continues legacy drafts and discards corrupt source metadata without retaining stale results', () => {
    const values = createExampleHousehold()
    const session = { values, step: 3, submitted: false }
    expect(restoreCalculatorSession(JSON.parse(JSON.stringify(session)))).toEqual(session)
    const old = { ...values, provenance: undefined }
    expect(usageSummary(restoreCalculatorSession({ ...session, values: old }).values).actual).toBe(12)
    expect(restoreCalculatorSession({ ...session, values: { ...values, provenance: { monthSources: ['average'] } } })).toEqual(createCalculatorSession())
    expect(restoreCalculatorSession({ values: { ...values, phase: 'unknown' }, step: 4, submitted: true })).toMatchObject({ step: 2, submitted: false })
  })

  it('invalidates comparisons when only a reading source changes and preserves synthetic quotes on restore', () => {
    const data = new Map<string, string>()
    vi.stubGlobal('window', { sessionStorage: { setItem: (key: string, value: string) => data.set(key, value), getItem: (key: string) => data.get(key) } })
    const values = createExampleHousehold()
    const calculator = { values, step: 4, submitted: true }
    const draft = newQuoteSession()
    draft.values.batteryIncluded = 'no'
    const quote = reuseCalculator(draft, calculator)
    expect(quoteMatch(quote, calculator)).toBe('matched')
    expect(quoteMatch(quote, { ...calculator, values: changeMonth(values, 0, values.monthlyKwh[0], true) })).toBe('outdated')
    saveQuoteSession(quote)
    expect(readQuoteSession()).toEqual(quote)
    const unlinked = { ...quote, household: null }
    expect(calculatorForQuote(unlinked, true).values.provenance?.example).toBe(true)
    const printed = renderToStaticMarkup(<QuoteReportPage values={quote.values} exampleDerived={unlinked.exampleDerived} estimate={{ status: 'unavailable' }}
      monthlyBillRm={null} onEdit={noop} onCalculate={noop} onClear={noop} />)
    expect(printed).toContain('Synthetic example household')
  })

  it.each(['en', 'zh', 'ms'] as const)('labels inputs throughout review and reports in %s, even before a result', (language: Language) => {
    vi.stubGlobal('window', { localStorage: { getItem: (key: string) => key.endsWith('language') ? language : 'dark' } })
    const values = createExampleHousehold()
    const t = translator(language)
    const render = (page: React.ReactNode) => renderToStaticMarkup(<PreferencesProvider>{page}</PreferencesProvider>)
    const review = render(<CalculatorPage values={values} step={4} onChange={noop} onStepChange={noop} onCalculate={noop} />)
    const results = render(<AnalysisView values={values} state={{ status: 'unavailable' }} onReview={noop} onRetry={noop} onStartNew={noop} />)
    const report = render(<QuoteReportPage values={newQuoteSession().values} household={values} estimate={{ status: 'unavailable' }} monthlyBillRm={null}
      onEdit={noop} onCalculate={noop} onClear={noop} />)
    for (const markup of [review, results, report]) expect(markup).toContain(t('Synthetic example household'))
    for (const markup of [review, report]) expect(markup).toContain(t('{count} synthetic', { count: 12 }))
    expect(mapCalculatorInput(values).systemPriceRm).toBe(18000)
  })
})

describe('live and reported simple payback', () => {
  const claim = { totalRm: '18,000', monthlySavingsRm: '300', paybackYears: '5' }
  it('uses the stated precision, both supported saving periods and an explicitly entered rebate once', () => {
    expect(checkClaimPayback(claim)).toMatchObject({ consistent: true, years: 5, fromMonthly: true })
    expect(checkClaimPayback({ ...claim, paybackYears: '9' })?.consistent).toBe(false)
    const amounts = { ...claim, annualSavingsRm: '3000', claimRebateRm: '3000' }
    const result = checkClaimPayback(amounts)!
    expect(result).toMatchObject({ years: 5, net: 15000, consistent: true, fromMonthly: false })
    const evidence = paybackEvidence(result, en)
    const quote = newQuoteSession()
    const form = renderToStaticMarkup(<ClaimCheck amounts={amounts} />)
    const report = renderToStaticMarkup(<QuoteReportPage values={{ ...quote.values, ...amounts }} estimate={{ status: 'unavailable' }}
      monthlyBillRm={null} onEdit={noop} onCalculate={noop} onClear={noop} />)
    expect(form).toContain(evidence)
    expect(report).toContain(evidence)
    expect(mapCalculatorInput({ ...createExampleHousehold(), claimRebateRm: '3000' }).includeRebate).toBe(false)
  })

  it('protects zero savings, missing or invalid entries and rebates larger than the price', () => {
    expect(checkClaimPayback({ ...claim, monthlySavingsRm: '0' })).toMatchObject({ years: null, consistent: false })
    for (const overrides of [{ totalRm: '' }, { monthlySavingsRm: '-1' }, { monthlySavingsRm: '' }, { paybackYears: '0' }, { claimRebateRm: '18001' }]) {
      expect(checkClaimPayback({ ...claim, ...overrides })).toBeNull()
    }
  })
})
