import { emptyCalculatorForm, validateCalculatorStep, type CalculatorFormValues } from './calculatorForm'
import { monthSource, restoreProvenance, sameInputSources } from './smartInputs'
import { restoreCalculatorSession, type CalculatorSession } from './calculatorSession'
import { emptyQuote, quoteNumber, validateQuote, type QuoteValues } from './quoteForm'
import type { QuoteEstimate } from './quoteReview'
import type { AnalysisState } from './analysisRequest'

// Keep a snapshot of the household, roof and finance settings used by this quote.
export type Household = Omit<CalculatorFormValues,
  'quotedSystemSizeKwp' | 'quotedPriceMyr' | 'claimedMonthlySavingsMyr' | 'claimedPaybackYears' | 'claimRebateRm'>

export interface QuoteSession {
  values: QuoteValues
  household: Household | null
  exampleDerived?: boolean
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

export function householdFrom(values: CalculatorFormValues): Household {
  const { location, daytimeUsage, monthlyBillMyr, monthlyUsageKwh, latitude, longitude, tiltDeg,
    azimuthDeg, monthlyKwh, phase, airconNightHours, inverterKwac, includeRebate } = values
  return { location, daytimeUsage, monthlyBillMyr, monthlyUsageKwh, latitude, longitude, tiltDeg,
    azimuthDeg, monthlyKwh: [...monthlyKwh], phase, airconNightHours, inverterKwac, includeRebate,
    ...(values.provenance ? { provenance: restoreProvenance(values.provenance) } : {}) }
}

export function reuseCalculator(quote: QuoteSession, calculator: CalculatorSession): QuoteSession {
  if (!calculator.submitted) return quote
  const input = calculator.values
  const current = quote.values
  return {
    generated: false,
    calculatorDraft: null,
    household: householdFrom(input),
    ...(quote.exampleDerived || input.provenance?.example ? { exampleDerived: true } : {}),
    values: {
      ...current,
      systemKwp: current.systemKwp || input.quotedSystemSizeKwp,
      totalRm: current.totalRm || input.quotedPriceMyr,
      monthlySavingsRm: current.monthlySavingsRm || input.claimedMonthlySavingsMyr,
      paybackYears: current.paybackYears || input.claimedPaybackYears,
      claimRebateRm: current.claimRebateRm || (!current.totalRm || sameAmount(current.totalRm, input.quotedPriceMyr) ? input.claimRebateRm : ''),
    },
  }
}

export function calculatorForQuote(quote: QuoteSession, editHousehold: boolean): CalculatorSession {
  const values = {
    ...emptyCalculatorForm,
    ...quote.household,
    monthlyKwh: [...(quote.household?.monthlyKwh ?? emptyCalculatorForm.monthlyKwh)],
    quotedSystemSizeKwp: quote.values.systemKwp,
    quotedPriceMyr: quote.values.totalRm,
    claimedMonthlySavingsMyr: quote.values.monthlySavingsRm,
    claimedPaybackYears: quote.values.paybackYears,
    claimRebateRm: quote.values.claimRebateRm,
  }
  if (quote.exampleDerived && !values.provenance?.example) {
    const monthSources = values.monthlyKwh.map((_, index) => monthSource(values, index))
    values.provenance = { ...values.provenance, example: true, monthSources }
  }
  const firstInvalid = [1, 2, 3].find(n => Object.keys(validateCalculatorStep(n, values)).length > 0)
  return { values, submitted: false, step: editHousehold ? 1 : firstInvalid ?? 4 }
}

function sameAmount(a: string, b: string): boolean {
  const left = quoteNumber(a)
  return left === null ? !a.trim() && !b.trim() : left === quoteNumber(b)
}

// Compare fields used by the current calculator's financial estimates. Installer
// claims are displayed alongside the estimates and do not determine their values.
export function quoteMatch(quote: QuoteSession, calculator: CalculatorSession): 'matched' | 'outdated' | 'unavailable' {
  const home = quote.household
  if (!home) return 'unavailable'
  const input = calculator.values
  const numericSettings = ['latitude', 'longitude', 'tiltDeg', 'azimuthDeg', 'airconNightHours', 'inverterKwac', 'monthlyBillMyr'] as const
  if (!calculator.submitted || !sameInputSources(home, input) || home.location !== input.location || home.daytimeUsage !== input.daytimeUsage
    || home.phase !== input.phase || home.includeRebate !== input.includeRebate
    || numericSettings.some(field => !sameAmount(home[field], input[field]))
    || home.monthlyKwh.length !== 12 || input.monthlyKwh.length !== 12
    || home.monthlyKwh.some((month, i) => !sameAmount(month, input.monthlyKwh[i]))
    || !sameAmount(quote.values.systemKwp, input.quotedSystemSizeKwp)
    || !sameAmount(quote.values.totalRm, input.quotedPriceMyr)) return 'outdated'
  return supportsQuoteComparison(quote.values) ? 'matched' : 'unavailable'
}

export function supportsQuoteComparison(values: QuoteValues): boolean {
  return values.batteryIncluded === 'no' && (quoteNumber(values.batteryCostRm) ?? 0) === 0
}

export function quoteEstimate(match: ReturnType<typeof quoteMatch>, state: AnalysisState, showExample: boolean): QuoteEstimate {
  if (match !== 'matched') return { status: match }
  if (state.status !== 'ready') return state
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
      if (field === 'claimRebateRm' && value === undefined) continue // Pre-smart-input quotations.
      if (typeof value !== 'string') return blank
      if ((field === 'batteryIncluded' || field === 'taxesIncluded' || field === 'maintenanceIncluded') && !choices.includes(value)) return blank
      values[field] = value
    }
    let household: Household | null = null
    const home = saved.household
    if (home && ['location', 'daytimeUsage', 'monthlyBillMyr', 'monthlyUsageKwh'].every(field => typeof home[field] === 'string')) {
      const defaults = householdFrom(emptyCalculatorForm)
      const fields = Object.keys(defaults) as (keyof Household)[]
      const valid = fields.every(field => field === 'monthlyKwh'
        ? Array.isArray(home.monthlyKwh) && home.monthlyKwh.length === 12 && home.monthlyKwh.every((value: unknown) => typeof value === 'string')
        : typeof home[field] === 'string')
      if (valid) {
        // Preserve partial linked details while editing the quote. The form
        // validates a complete household and system before any analysis runs.
        household = householdFrom({ ...emptyCalculatorForm, ...home })
      } else if (!('monthlyKwh' in home)) {
        // Old reviews have no roof, billing history or occupancy preset. Keep the
        // known fields available for editing, but require a new engine calculation.
        household = { ...defaults, location: home.location, monthlyBillMyr: home.monthlyBillMyr, monthlyUsageKwh: home.monthlyUsageKwh }
      }
    }
    const calculatorDraft = saved.calculatorDraft ? restoreCalculatorSession(saved.calculatorDraft) : null
    return { values, household, calculatorDraft, ...(saved.exampleDerived === true ? { exampleDerived: true } : {}), generated: saved.generated === true && !Object.keys(validateQuote(values)).length }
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
