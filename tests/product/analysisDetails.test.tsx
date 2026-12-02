import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { HouseholdSummary, InstallerClaims, CalculationTransparency, BeforeYouDecide } from '../../src/components/AnalysisDetails'
import { emptyCalculatorForm } from '../../src/lib/calculatorForm'
import { getDemoResults } from '../../src/lib/mockSolarAdapter'
import { DEMO_LABEL } from '../../src/lib/solarAnalysis'

const values = { ...emptyCalculatorForm, location: 'Perak', monthlyBillMyr: '0', quotedPriceMyr: '18,500', quotedSystemSizeKwp: '5' }
const demo = getDemoResults(values)

describe('homeowner analysis details', () => {
  it('keeps user inputs separate from examples and displays valid zero and missing inputs', () => {
    const html = renderToStaticMarkup(<HouseholdSummary values={values} />)
    for (const text of ['Your inputs', 'Perak', 'RM 0', 'RM 18,500', '5 kWp', 'Not provided']) expect(html).toContain(text)
    expect(html).not.toContain(DEMO_LABEL)
  })

  it('explains how to add missing claims', () => {
    const html = renderToStaticMarkup(<InstallerClaims values={values} analysis={demo} onReview={() => {}} />)
    expect(html).toContain('No installer claim was provided.')
    expect(html).toContain('Edit quotation inputs')
  })

  it('compares grouped input with the fixed example, including payback direction and zero claims', () => {
    const claimed = { ...values, claimedMonthlySavingsMyr: '1,180', claimedPaybackYears: '6.5' }
    const html = renderToStaticMarkup(<InstallerClaims values={claimed} analysis={demo} onReview={() => {}} />)
    expect(html).toContain(DEMO_LABEL)
    expect(html).toMatch(/RM 1,000(?:\.00)? higher than the illustrative estimate/)
    expect(html).toContain('1.5 years shorter than the illustrative estimate')
    const zero = renderToStaticMarkup(<InstallerClaims values={{ ...values, claimedMonthlySavingsMyr: '0' }} analysis={demo} onReview={() => {}} />)
    expect(zero).toMatch(/RM 180(?:\.00)? lower/)
    expect(zero).toContain('No installer claim was provided.')
  })

  it('consistently identifies unavailable comparisons and payback that is never reached', () => {
    const html = renderToStaticMarkup(<InstallerClaims
      values={{ ...values, claimedMonthlySavingsMyr: '200', claimedPaybackYears: '10' }}
      analysis={{ ...demo, source: 'engine', monthlySavingsRm: null, payback: { status: 'not-reached' } }}
      onReview={() => {}} />)
    expect(html).toContain('No payback within the modeled period')
    expect(html).toContain('The estimate is unavailable for comparison.')
    expect(html).not.toContain(DEMO_LABEL)
  })

  it('exposes assumptions, supplied metadata, dates and limitations in a native disclosure', () => {
    const html = renderToStaticMarkup(<CalculationTransparency values={values} analysis={{
      ...demo, assumptions: [{ label: 'Generation model', value: 'Example' }], sources: ['Illustrative fixture'],
      limitations: ['Financing excluded'], warnings: ['Check input'], effectiveDates: ['Example period'],
    }} />)
    for (const text of ['<details', '<summary', 'How We Calculated This', 'Perak', 'Generation model', 'Illustrative fixture', 'Financing excluded', 'Check input', 'Example period']) expect(html).toContain(text)
    const advice = renderToStaticMarkup(<BeforeYouDecide />)
    expect(advice.match(/<li>/g)).toHaveLength(6)
  })
})
