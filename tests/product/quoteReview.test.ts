import { translator } from '../../src/lib/i18n'
import { localizeQuoteModelText } from '../../src/lib/locales/quote'
import { describe, expect, it } from 'vitest'
import { emptyCalculatorForm } from '../../src/lib/calculatorForm'
import { getDemoResults } from '../../src/lib/mockSolarAdapter'
import { emptyQuote, type QuoteValues } from '../../src/lib/quoteForm'
import { reviewQuote, type QuoteEstimate } from '../../src/lib/quoteReview'
import type { SolarAnalysis } from '../../src/lib/solarAnalysis'

const minimal: QuoteValues = { ...emptyQuote, installerName: 'Test installer', systemKwp: '5.0', totalRm: '20,000' }
const missing: QuoteEstimate = { status: 'unavailable' }
const demo = getDemoResults(emptyCalculatorForm)
const engine: SolarAnalysis = { ...demo, source: 'engine' }

function review(extra: Partial<QuoteValues> = {}, estimate: QuoteEstimate = missing, bill: number | null = null) {
  return reviewQuote({ ...minimal, ...extra }, bill, estimate)
}

function finding(extra: Partial<QuoteValues>, title: string) {
  return review(extra).findings.find(item => item.title === title)
}

describe('manual quotation arithmetic', () => {
  it('prices kWp using only the quoted amounts and avoids missing or zero denominators', () => {
    expect(review().pricePerKwp).toBe(4000)
    expect(review({ systemKwp: '' }).pricePerKwp).toBeNull()
    expect(review({ systemKwp: '0' }).pricePerKwp).toBeNull()
    expect(review({ totalRm: '' }).pricePerKwp).toBeNull()
  })

  it('allows rounding in printed monthly and annual claims without treating actual discrepancies as consistent', () => {
    expect(finding({ monthlySavingsRm: '100', annualSavingsRm: '1,205' }, 'Monthly and annual savings')?.category).toBe('Consistent')
    expect(finding({ monthlySavingsRm: '100.00', annualSavingsRm: '1,205.00' }, 'Monthly and annual savings')?.category).toBe('Potential Inconsistency')
    expect(finding({ monthlySavingsRm: '100', annualSavingsRm: '' }, 'Monthly and annual savings')).toBeUndefined()
  })

  it('checks the installer’s own simple-payback assumption and handles zero annual savings', () => {
    expect(finding({ annualSavingsRm: '2,000', paybackYears: '10' }, 'Simple-payback arithmetic')?.category).toBe('Consistent')
    expect(finding({ annualSavingsRm: '2,000', paybackYears: '6' }, 'Simple-payback arithmetic')?.category).toBe('Potential Inconsistency')
    const zero = finding({ annualSavingsRm: '0', paybackYears: '5' }, 'Simple-payback arithmetic')
    expect(zero?.category).toBe('Potential Inconsistency')
    expect(zero?.evidence).not.toMatch(/Infinity|NaN/)
    expect(finding({ paybackYears: '9' }, 'Annual savings behind payback')?.category).toBe('Needs Clarification')
  })

  it('counts DC panel watts and allows quoted precision, with an AC interpretation question for discrepancies', () => {
    expect(finding({ panelCount: '10', panelWp: '500' }, 'Panel capacity')?.category).toBe('Consistent')
    expect(finding({ panelCount: '10', panelWp: '504' }, 'Panel capacity')?.category).toBe('Consistent')
    const mismatch = finding({ panelCount: '10', panelWp: '400' }, 'Panel capacity')
    expect(mismatch?.category).toBe('Potential Inconsistency')
    expect(mismatch?.question).toContain('AC inverter')
  })

  it('asks about credits only when an entered current bill is below the claim', () => {
    const extra = { monthlySavingsRm: '210' }
    expect(review(extra, missing, 200).findings.find(f => f.title === 'Savings above the household bill')?.category).toBe('Needs Clarification')
    expect(review(extra, missing, 210).findings.some(f => f.title === 'Savings above the household bill')).toBe(false)
    expect(review(extra).findings.some(f => f.title === 'Savings above the household bill')).toBe(false)
  })
})

describe('cost lines, terms and installer questions', () => {
  const full = { panelCostRm: '10,000', inverterCostRm: '5,000', labourCostRm: '5,000', batteryIncluded: 'no', otherFeesRm: '0' } as const

  it('preserves unknown cost lines and reports the signed unallocated amount', () => {
    const onlyTotal = review().costs
    expect(onlyTotal.items.every(item => item.amount === null)).toBe(true)
    expect(onlyTotal.remainder).toBeNull()
    const partial = review({ inverterCostRm: '4,250' }).costs
    expect(partial.complete).toBe(false)
    expect(partial.remainder).toBe(15750)
    expect(review({ panelCostRm: '22,000' }).costs.remainder).toBe(-2000)
  })

  it('reconciles complete amounts while preserving an excluded battery as inapplicable', () => {
    expect(review(full).costs.complete).toBe(true)
    expect(finding(full, 'Itemized installation costs')?.category).toBe('Consistent')
    expect(finding({ ...full, otherFeesRm: '200' }, 'Itemized installation costs')?.category).toBe('Potential Inconsistency')
    expect(review({ ...full, batteryIncluded: 'yes' }).costs.complete).toBe(false)
    expect(finding({ ...full, batteryCostRm: '300' }, 'Battery charge without a battery')?.category).toBe('Potential Inconsistency')
  })

  it('derives installer questions from specific missing terms, equipment and warranty data', () => {
    const result = review({ batteryIncluded: 'yes', inverterWarrantyYears: '8', productWarrantyYears: '0' })
    const warranties = result.findings.find(item => item.title === 'Warranty terms')
    expect(warranties?.evidence).toContain('workmanship')
    expect(warranties?.evidence).not.toMatch(/inverter|panel product/)
    expect(result.questions).toContain('What are the battery’s model and usable capacity in kWh?')
    expect(new Set(result.questions).size).toBe(result.questions.length)
    expect(result.findings.every(item => [item.evidence, item.explanation, item.why, item.question].every(Boolean))).toBe(true)
  })
})

describe('independent estimates and installer claims', () => {
  it('returns four claim rows and safely handles missing claims and unavailable or stale estimates', () => {
    expect(review().comparisons).toHaveLength(4)
    expect(review().comparisons.every(row => row.explanation === 'No installer claim was provided.')).toBe(true)
    const stale = review({ monthlySavingsRm: '220' }, {status:'outdated'})
    expect(stale.comparisons[0].estimate).toBe('Unavailable')
    expect(stale.comparisons[0].absoluteDifference).toBe('—')
    expect(stale.findings.some(f => f.title === 'Previous calculation is outdated')).toBe(true)
  })

  it('computes absolute differences and percentages against a real positive estimate', () => {
    const compared = review({ monthlySavingsRm: '225', annualSavingsRm: '0', paybackYears: '6', annualGenerationKwh: '7,200' }, { status: 'engine', analysis: engine })
    expect(compared.comparisons[0]).toMatchObject({ absoluteDifference: 'RM 45', percentageDifference: '25%', estimate: 'RM 180' })
    expect(compared.comparisons[1]).toMatchObject({ claim: 'RM 0', percentageDifference: '100%' })
    expect(compared.comparisons[2].absoluteDifference).toBe('2 years')
    expect(compared.comparisons[3].percentageDifference).toBe('0%')
  })

  it('shows model questions only for the matching quote and the claim actually assessed', () => {
    const model: SolarAnalysis = {
      ...engine, assessedClaims: { monthlySavingsRm: 225 }, flags: [
        { id: 'savings_assume_full_offset', severity: 'warning', title: 'Savings estimate',
          explanation: 'The estimated savings differ.', questionForInstaller: 'What export credits are assumed?' },
        { id: 'exceeds_phase_limit', severity: 'info', title: 'Inverter rating',
          explanation: 'Confirm the quoted rating.', questionForInstaller: 'What is the rated inverter capacity?' },
      ],
    }
    const matching = review({ monthlySavingsRm: '225.00' }, { status: 'engine', analysis: model })
    expect(matching.modelChecks.map(flag => flag.id)).toEqual(['savings_assume_full_offset', 'exceeds_phase_limit'])
    expect(matching.questions).toContain('What export credits are assumed?')
    for (const changed of ['200', '']) {
      const updated = review({ monthlySavingsRm: changed }, { status: 'engine', analysis: model })
      expect(updated.modelChecks.map(flag => flag.id)).toEqual(['exceeds_phase_limit'])
      expect(updated.questions).not.toContain('What export credits are assumed?')
    }
    expect(review({}, { status: 'outdated' }).modelChecks).toEqual([])
  })

  it('uses illustrative language for demos and never treats them as an independent assessment', () => {
    const result = review({ monthlySavingsRm: '225' }, { status: 'demo', analysis: demo })
    expect(result.comparisons[0].explanation).toContain('illustrative example')
    expect(result.findings.some(f => f.category === 'Independent Estimate Pending')).toBe(true)
  })

  it('handles zero, negative, missing and unrecovered independent metrics without fake percentages', () => {
    const estimates: SolarAnalysis = { ...engine, monthlySavingsRm: 0, annualSavingsRm: -80,
      payback: { status: 'not-reached' }, energy: {...engine.energy, generationKwh: null} }
    const result = review({ monthlySavingsRm: '20', annualSavingsRm: '100', annualGenerationKwh: '0', paybackYears: '4' }, { status: 'engine', analysis: estimates })
    expect(result.comparisons[0]).toMatchObject({ absoluteDifference: 'RM 20', percentageDifference: 'Not applicable' })
    expect(result.comparisons[1]).toMatchObject({ absoluteDifference: 'RM 180', percentageDifference: 'Not applicable' })
    expect(result.comparisons[2].estimate).toBe('No payback within the modeled period')
    expect(result.comparisons[2].absoluteDifference).toBe('—')
    expect(result.comparisons[3].estimate).toBe('Unavailable')
  })
})

describe('localized quotation review', () => {
  it.each([
    ['zh', '每月与每年节省额', '光伏板品牌'],
    ['ms', 'Penjimatan bulanan dan tahunan', 'jenama panel'],
  ] as const)('renders %s findings and copyable questions with unchanged figures and categories', (language, title, equipment) => {
    const result = reviewQuote({ ...minimal, monthlySavingsRm: '100', annualSavingsRm: '2,000' }, null, missing, translator(language))
    const savings = result.findings.find(item => item.title === title)
    expect(savings?.category).toBe('Potential Inconsistency')
    expect(savings?.evidence).toMatch(/RM 100.*RM 1,200.*RM 2,000/)
    expect(savings?.explanation).not.toContain('The annual claim')
    expect(result.questions.some(question => question.includes(equipment))).toBe(true)
    expect(result.pricePerKwp).toBe(4000)
  })

  it('keeps the exact engine numbers and retains unknown source explanations', () => {
    const source = 'The quote gives a payback of 4.2 years. Our optimistic estimate is 7.8 years.'
    expect(localizeQuoteModelText(source, translator('en'))).toBe(source)
    expect(localizeQuoteModelText(source, translator('zh'))).toBe('报价注明的回本期是 4.2 年。 模型在乐观情景下预计为 7.8 年。')
    expect(localizeQuoteModelText('What would you charge for a 4.5 kWp system?', translator('ms'))).toBe('Berapakah harga yang dikenakan untuk sistem 4.5 kWp?')
    expect(localizeQuoteModelText('New engine message RM47.90.', translator('zh'))).toBe('New engine message RM47.90.')
  })
})
