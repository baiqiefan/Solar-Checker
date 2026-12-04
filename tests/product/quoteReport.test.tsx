import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { emptyQuote } from '../../src/lib/quoteForm'
import { emptyCalculatorForm } from '../../src/lib/calculatorForm'
import { getDemoResults } from '../../src/lib/mockSolarAdapter'
import { DEMO_LABEL } from '../../src/lib/solarAnalysis'
import { reviewQuote, type QuoteEstimate } from '../../src/lib/quoteReview'
import QuoteReportPage, { questionsToText } from '../../src/pages/QuoteReportPage'

const quote = { ...emptyQuote, installerName: 'Example company', totalRm: '20000', systemKwp: '5', monthlySavingsRm: '300', batteryIncluded: 'no' }
const sample = getDemoResults(emptyCalculatorForm)
const noAction = () => {}
function render(estimate: QuoteEstimate) {
  return renderToStaticMarkup(<QuoteReportPage values={quote} estimate={estimate} monthlyBillRm={null}
    onEdit={noAction} onCalculate={noAction} onClear={noAction} onRetry={noAction} />)
}

describe('quotation report', () => {
  it('generates a standalone report from manually entered values with no independent estimate', () => {
    const html = render({ status: 'unavailable' })
    for (const text of ['Your Solar Quotation Review', 'Example company', 'RM 4,000', 'Print / Save as PDF', 'Copy questions', 'independent estimate for this quotation is unavailable']) {
      expect(html).toContain(text)
    }
    expect(html).not.toContain(DEMO_LABEL)
    expect(html).not.toContain('class="qr-cost-plot"')
  })

  it('identifies illustrative figures in the executive summary and in the comparison', () => {
    const html = render({ status: 'demo', analysis: sample })
    expect(html.split(DEMO_LABEL).length - 1).toBeGreaterThanOrEqual(2)
    expect(html).toContain('Illustrative example')
    expect(html).toContain('RM 120')
    expect(render({ status: 'outdated' })).toContain('Recalculate with this quotation')
  })

  it('adds a targeted source question only for a matching actual estimate', () => {
    const engine = { ...sample, source: 'engine' as const }
    const real = reviewQuote(quote, null, { status: 'engine', analysis: engine })
    const demo = reviewQuote(quote, null, { status: 'demo', analysis: sample })
    expect(real.questions.some(q => q.includes('calculator assumptions'))).toBe(true)
    expect(demo.questions.some(q => q.includes('calculator assumptions'))).toBe(false)
  })

  it('keeps the manual review on solar data errors and distinguishes fetching from calculating', () => {
    const failed = render({ status: 'error', code: 'api-unavailable' })
    for (const text of ['solar data service is unavailable','Retry calculation','Print / Save as PDF','RM 4,000']) expect(failed).toContain(text)
    expect(failed).not.toContain(DEMO_LABEL)
    const loading = render({ status: 'loading', stage: 'loading-solar' })
    expect(loading).toContain('Loading solar data')
    expect(loading).not.toContain('Retry calculation')
    expect(render({ status: 'loading', stage: 'calculating' })).toContain('Calculating the matching household estimate')
    expect(render({ status: 'error', code: 'invalid-result' })).toContain('withheld the estimates')
  })

  it('formats the same questions displayed in the report for copying', () => {
    const questions = reviewQuote(quote, null, { status: 'unavailable' }).questions
    expect(questionsToText(questions).split('\n')).toEqual(questions.map((q, i) => (i + 1) + '. ' + q))
    expect(questionsToText([])).toBe('')
  })
})
