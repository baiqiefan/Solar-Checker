import { afterEach, describe, expect, it, vi } from 'vitest'
import { emptyCalculatorForm } from '../../src/lib/calculatorForm'
import { createCalculatorSession, type CalculatorSession } from '../../src/lib/calculatorSession'
import { getDemoResults } from '../../src/lib/mockSolarAdapter'
import { calculatorForQuote, newQuoteSession, quoteEstimate, quoteMatch, readQuoteSession, reuseCalculator, saveQuoteSession } from '../../src/lib/quoteSession'

const calculator: CalculatorSession = { submitted: true, step: 4, values: {
  ...emptyCalculatorForm, location: 'Penang', monthlyBillMyr: '300.00', daytimeUsage: 'low',
  latitude: '5.40', longitude: '100.33', tiltDeg: '10', azimuthDeg: '180',
  monthlyKwh: Array.from({ length: 12 }, (_, month) => String(350 + month)), phase: 'single',
  airconNightHours: '4', inverterKwac: '', includeRebate: 'no',
  quotedPriceMyr: '20,000', quotedSystemSizeKwp: '5', claimedMonthlySavingsMyr: '150',
} }

function solarOnlyQuote() {
  const draft = newQuoteSession()
  draft.values.batteryIncluded = 'no'
  return reuseCalculator(draft, calculator)
}

afterEach(() => vi.unstubAllGlobals())

describe('quote and calculator handoff', () => {
  it('fills blanks only when the user selects a completed calculator', () => {
    const quote = newQuoteSession()
    expect(reuseCalculator(quote, createCalculatorSession())).toBe(quote)
    quote.values.totalRm = '18,000'
    const linked = reuseCalculator(quote, calculator)
    expect(linked.values).toMatchObject({ totalRm: '18,000', systemKwp: '5', monthlySavingsRm: '150' })
    expect(linked.household?.location).toBe('Penang')
    expect(quoteMatch(linked, calculator)).toBe('outdated')
  })

  it('matches numeric equivalents and invalidates changed system and household inputs', () => {
    const quote = solarOnlyQuote()
    const equal = { ...quote, values: { ...quote.values, totalRm: '20000.00', systemKwp: '5.0' } }
    expect(quoteMatch(equal, calculator)).toBe('matched')
    expect(quoteMatch({ ...quote, values: { ...quote.values, systemKwp: '7' } }, calculator)).toBe('outdated')
    expect(quoteMatch(quote, { ...calculator, values: { ...calculator.values, monthlyBillMyr: '304' } })).toBe('outdated')
    expect(quoteMatch({ ...quote, values: { ...quote.values, batteryIncluded: 'yes' } }, calculator)).toBe('unavailable')
    expect(quoteMatch({ ...quote, values: { ...quote.values, batteryIncluded: 'unknown' } }, calculator)).toBe('unavailable')
    expect(quoteMatch({ ...quote, values: { ...quote.values, batteryCostRm: '10' } }, calculator)).toBe('unavailable')
    expect(quoteMatch(newQuoteSession(), calculator)).toBe('unavailable')
  })

  it('matches each engine setting and keeps an independent snapshot of all twelve readings', () => {
    const quote = solarOnlyQuote()
    const input = calculator.values
    expect(quote.household!.monthlyKwh).not.toBe(input.monthlyKwh)
    const changes: Partial<typeof input>[] = [
      { location: 'Selangor' }, { latitude: '5.45' }, { longitude: '100.32' }, { tiltDeg: '11' },
      { azimuthDeg: '90' }, { monthlyKwh: [...input.monthlyKwh.slice(0, 11), '199'] },
      { daytimeUsage: 'high' }, { phase: 'three' }, { airconNightHours: '7' },
      { inverterKwac: '4.5' }, { includeRebate: 'yes' },
    ]
    for (const updated of changes) {
      expect(quoteMatch(quote, { ...calculator, values: { ...input, ...updated } })).toBe('outdated')
    }
    expect(quoteMatch(quote, { ...calculator, values: { ...input,
      latitude: '5.4000', tiltDeg: '10.00', claimedMonthlySavingsMyr: '999', claimedPaybackYears: '3',
    } })).toBe('matched')
  })

  it('starts an unlinked quotation with an empty household and only the explicitly entered quote values', () => {
    const quote = newQuoteSession()
    quote.values.totalRm = '12000'
    quote.values.systemKwp = '3'
    const draft = calculatorForQuote(quote, false)
    expect(draft.step).toBe(1)
    expect(draft.values).toMatchObject({ location: '', latitude: '', quotedPriceMyr: '12000', quotedSystemSizeKwp: '3' })
    expect(draft.values.monthlyKwh.every(month => month === '')).toBe(true)
  })

  it('hides demo output by default and never reuses stale results', () => {
    const analysis = getDemoResults(calculator.values)
    const demo = { status: 'ready' as const, analysis }
    expect(quoteEstimate('matched', demo, false)).toEqual({ status: 'unavailable' })
    expect(quoteEstimate('matched', demo, true).status).toBe('demo')
    expect(quoteEstimate('outdated', demo, true)).toEqual({ status: 'outdated' })
    expect(quoteEstimate('matched', { status: 'error' }, true)).toEqual({ status: 'error' })
    expect(quoteEstimate('matched', { status: 'error', code: 'api-unavailable' }, true)).toEqual({ status: 'error', code: 'api-unavailable' })
    expect(quoteEstimate('matched', { status: 'loading', stage: 'calculating' }, false)).toEqual({ status: 'loading', stage: 'calculating' })
    expect(quoteEstimate('matched', { status: 'ready', analysis: { ...analysis, source: 'engine' } }, false).status).toBe('engine')
  })

  it('stages recalculation without overwriting the previous completed calculator', () => {
    const quote = solarOnlyQuote()
    quote.values.totalRm = '22,000'
    const staged = calculatorForQuote(quote, false)
    expect(staged).toMatchObject({ step: 4, submitted: false, values: { quotedPriceMyr: '22,000', location: 'Penang' } })
    expect(calculator.values.quotedPriceMyr).toBe('20,000')
    expect(calculatorForQuote(quote, true).step).toBe(1)
  })

  it('restores only validated manual fields and removes the saved review when cleared', () => {
    const data = new Map<string, string>()
    vi.stubGlobal('window', { sessionStorage: {
      setItem: (k: string, v: string) => data.set(k, v), getItem: (k: string) => data.get(k) ?? null,
      removeItem: (k: string) => data.delete(k),
    } })
    const quote = solarOnlyQuote()
    quote.values.installerName = 'Example installer'
    quote.generated = true
    saveQuoteSession(quote)
    expect(readQuoteSession()).toEqual(quote)
    const oldPayload = { ...quote, household: { location: 'Penang', monthlyBillMyr: '300.00', monthlyUsageKwh: '350', daytimeUsage: 'low' } }
    data.set('solar-checker:quote:v1', JSON.stringify(oldPayload))
    const restored = readQuoteSession()
    expect(restored.generated).toBe(true)
    expect(restored.household).toMatchObject({ location: 'Penang', latitude: '', daytimeUsage: '' })
    expect(quoteMatch(restored, calculator)).toBe('outdated')
    expect(calculatorForQuote(restored, false).step).toBe(1)
    quote.values.totalRm = '-20'
    saveQuoteSession(quote)
    expect(readQuoteSession().generated).toBe(false)
    saveQuoteSession(newQuoteSession())
    expect(data.size).toBe(0)
  })
})
