import { afterEach, describe, expect, it, vi } from 'vitest'
import { emptyCalculatorForm } from '../../src/lib/calculatorForm'
import { createCalculatorSession, type CalculatorSession } from '../../src/lib/calculatorSession'
import { getDemoResults } from '../../src/lib/mockSolarAdapter'
import { calculatorForQuote, newQuoteSession, quoteEstimate, quoteMatch, readQuoteSession, reuseCalculator, saveQuoteSession } from '../../src/lib/quoteSession'

const calculator: CalculatorSession = { submitted: true, step: 4, values: {
  ...emptyCalculatorForm, location: 'Penang', monthlyBillMyr: '300.00', daytimeUsage: 'low',
  quotedPriceMyr: '20,000', quotedSystemSizeKwp: '5', claimedMonthlySavingsMyr: '150',
} }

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
    const quote = reuseCalculator(newQuoteSession(), calculator)
    const equal = { ...quote, values: { ...quote.values, totalRm: '20000.00', systemKwp: '5.0' } }
    expect(quoteMatch(equal, calculator)).toBe('matched')
    expect(quoteMatch({ ...quote, values: { ...quote.values, systemKwp: '7' } }, calculator)).toBe('outdated')
    expect(quoteMatch(quote, { ...calculator, values: { ...calculator.values, monthlyBillMyr: '304' } })).toBe('outdated')
    expect(quoteMatch({ ...quote, values: { ...quote.values, batteryIncluded: 'yes' } }, calculator)).toBe('unavailable')
    expect(quoteMatch(newQuoteSession(), calculator)).toBe('unavailable')
  })

  it('hides demo output by default and never reuses stale results', () => {
    const analysis = getDemoResults(calculator.values)
    const demo = { status: 'ready' as const, analysis }
    expect(quoteEstimate('matched', demo, false)).toEqual({ status: 'unavailable' })
    expect(quoteEstimate('matched', demo, true).status).toBe('demo')
    expect(quoteEstimate('outdated', demo, true)).toEqual({ status: 'outdated' })
    expect(quoteEstimate('matched', { status: 'error' }, true)).toEqual({ status: 'error' })
    expect(quoteEstimate('matched', { status: 'ready', analysis: { ...analysis, source: 'engine' } }, false).status).toBe('engine')
  })

  it('stages recalculation without overwriting the previous completed calculator', () => {
    const quote = reuseCalculator(newQuoteSession(), calculator)
    quote.values.totalRm = '22,000'
    const staged = calculatorForQuote(quote, calculator, false)
    expect(staged).toMatchObject({ step: 4, submitted: false, values: { quotedPriceMyr: '22,000', location: 'Penang' } })
    expect(calculator.values.quotedPriceMyr).toBe('20,000')
    expect(calculatorForQuote(quote, calculator, true).step).toBe(1)
  })

  it('restores only validated manual fields and removes the saved review when cleared', () => {
    const data = new Map<string, string>()
    vi.stubGlobal('window', { sessionStorage: {
      setItem: (k: string, v: string) => data.set(k, v), getItem: (k: string) => data.get(k) ?? null,
      removeItem: (k: string) => data.delete(k),
    } })
    const quote = reuseCalculator(newQuoteSession(), calculator)
    quote.values.installerName = 'Example installer'
    quote.generated = true
    saveQuoteSession(quote)
    expect(readQuoteSession()).toEqual(quote)
    quote.values.totalRm = '-20'
    saveQuoteSession(quote)
    expect(readQuoteSession().generated).toBe(false)
    saveQuoteSession(newQuoteSession())
    expect(data.size).toBe(0)
  })
})
