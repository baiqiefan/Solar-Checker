import { emptyCalculatorForm, validateCalculatorStep, type CalculatorFormValues } from './calculatorForm'
import { restoreCalculatorSession, type CalculatorSession } from './calculatorSession'
import { emptyQuote, quoteNumber, validateQuote, type QuoteValues } from './quoteForm'
import type { QuoteEstimate } from './quoteReview'
import type { AnalysisState } from './analysisRequest'

export type Household = Pick<CalculatorFormValues, 'location' | 'daytimeUsage' | 'monthlyBillMyr' | 'monthlyUsageKwh'>

export interface QuoteSession {
  values: QuoteValues
  household: Household | null
  generated: boolean
  calculatorDraft: CalculatorSession | null
}

const key = 'solar-checker:quote:v1'
const choices = ['yes', 'no', 'unknown']

export function newQuoteSession(): QuoteSession {
  return { values: { ...emptyQuote }, household: null, generated: false, calculatorDraft: null }
}

export function hasQuoteDraft(quote: QuoteSession) {
  return !!quote.calculatorDraft || !!quote.household || Object.keys(emptyQuote).some(name => {
    const field = name as keyof QuoteValues
    return quote.values[field] !== emptyQuote[field]
  })
}

export function householdFrom({ location, daytimeUsage, monthlyBillMyr, monthlyUsageKwh }: CalculatorFormValues): Household {
  return { location, daytimeUsage, monthlyBillMyr, monthlyUsageKwh }
}

export function reuseCalculator(quote: QuoteSession, calculator: CalculatorSession): QuoteSession {
  if (!calculator.submitted) return quote
  const input = calculator.values
  const current = quote.values
  return {
    generated: false,
    calculatorDraft: null,
    household: householdFrom(input),
    values: {
      ...current,
      systemKwp: current.systemKwp || input.quotedSystemSizeKwp,
      totalRm: current.totalRm || input.quotedPriceMyr,
      monthlySavingsRm: current.monthlySavingsRm || input.claimedMonthlySavingsMyr,
      paybackYears: current.paybackYears || input.claimedPaybackYears,
    },
  }
}

export function calculatorForQuote(quote: QuoteSession, calculator: CalculatorSession, editHousehold: boolean): CalculatorSession {
  const values = {
    ...calculator.values,
    ...(quote.household ?? {}),
    quotedSystemSizeKwp: quote.values.systemKwp || calculator.values.quotedSystemSizeKwp,
    quotedPriceMyr: quote.values.totalRm || calculator.values.quotedPriceMyr,
    claimedMonthlySavingsMyr: quote.values.monthlySavingsRm,
    claimedPaybackYears: quote.values.paybackYears,
  }
  const firstInvalid = [1, 2, 3].find(n => Object.keys(validateCalculatorStep(n, values)).length > 0)
  return { values, submitted: false, step: editHousehold ? 1 : firstInvalid ?? 4 }
}

// Compare fields used by the current calculator's financial estimates. Installer
// claims are displayed alongside the estimates and do not determine their values.
export function quoteMatch(quote: QuoteSession, calculator: CalculatorSession): 'matched' | 'outdated' | 'unavailable' {
  const home = quote.household
  if (!home) return 'unavailable'
  const input = calculator.values
  if (!calculator.submitted || home.location !== input.location || home.daytimeUsage !== input.daytimeUsage
    || quoteNumber(home.monthlyBillMyr) !== quoteNumber(input.monthlyBillMyr)
    || quoteNumber(home.monthlyUsageKwh) !== quoteNumber(input.monthlyUsageKwh)
    || quoteNumber(quote.values.systemKwp) !== quoteNumber(input.quotedSystemSizeKwp)
    || quoteNumber(quote.values.totalRm) !== quoteNumber(input.quotedPriceMyr)) return 'outdated'
  // The current calculator cannot describe a battery-inclusive system.
  return quote.values.batteryIncluded === 'yes' ? 'unavailable' : 'matched'
}

export function quoteEstimate(match: ReturnType<typeof quoteMatch>, state: AnalysisState, showExample: boolean): QuoteEstimate {
  if (match !== 'matched') return { status: match }
  if (state.status !== 'ready') return { status: state.status }
  if (state.analysis.source === 'demo' && !showExample) return { status: 'unavailable' }
  return { status: state.analysis.source, analysis: state.analysis }
}

export function readQuoteSession(): QuoteSession {
  const blank = newQuoteSession()
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(key) ?? 'null')
    if (!saved?.values) return blank
    const values = { ...emptyQuote }
    for (const field of Object.keys(values) as (keyof QuoteValues)[]) {
      const value = saved.values[field]
      if (typeof value !== 'string') return blank
      if ((field === 'batteryIncluded' || field === 'taxesIncluded' || field === 'maintenanceIncluded') && !choices.includes(value)) return blank
      values[field] = value
    }
    let household: Household | null = null
    const home = saved.household
    if (home && ['location', 'daytimeUsage', 'monthlyBillMyr', 'monthlyUsageKwh'].every(field => typeof home[field] === 'string')) {
      const candidate = { ...emptyCalculatorForm, ...householdFrom(home) }
      if ([1, 2].every(step => !Object.keys(validateCalculatorStep(step, candidate)).length)) household = householdFrom(candidate)
    }
    const calculatorDraft = saved.calculatorDraft ? restoreCalculatorSession(saved.calculatorDraft) : null
    return { values, household, calculatorDraft, generated: saved.generated === true && !Object.keys(validateQuote(values)).length }
  } catch {
    return blank
  }
}

export function saveQuoteSession(quote: QuoteSession) {
  try {
    if (hasQuoteDraft(quote)) window.sessionStorage.setItem(key, JSON.stringify(quote))
    else window.sessionStorage.removeItem(key)
  } catch {
    // Browsers with storage disabled still support an in-memory review.
  }
}
