import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { requestAnalysis, type AnalysisState } from '../../src/lib/analysisRequest'
import { emptyCalculatorForm } from '../../src/lib/calculatorForm'
import { createCalculatorSession } from '../../src/lib/calculatorSession'
import { getDemoResults } from '../../src/lib/mockSolarAdapter'
import { DEMO_LABEL, type SolarAnalysis } from '../../src/lib/solarAnalysis'
import { AnalysisView } from '../../src/pages/ResultsPage'

const values = { ...emptyCalculatorForm, location: 'Penang', monthlyBillMyr: '295' }
const example = getDemoResults(values)

function renderState(state: AnalysisState) {
  return renderToStaticMarkup(<AnalysisView values={values} state={state} onReview={() => {}} onStartNew={() => {}} onRetry={() => {}} />)
}

describe('results dashboard', () => {
  it('marks all four financial cards and three charts as examples and keeps the user bill separate', () => {
    const html = renderState({ status: 'ready', analysis: example })
    const cards = html.match(/<article\b[^>]*>[\s\S]*?<\/article>/g) ?? []
    const figures = html.match(/<figure\b[^>]*>[\s\S]*?<\/figure>/g) ?? []
    expect(cards).toHaveLength(4)
    expect(figures).toHaveLength(3)
    for (const part of [...cards, ...figures]) expect(part).toContain(DEMO_LABEL)
    for (const value of ['RM 180', 'RM 2,160', 'RM 140', '8 years']) expect(cards.join('')).toContain(value)
    expect(html).toContain('Penang')
    expect(html).toContain('RM 295')
    expect(html).toContain('RM 320')
    expect(html).toContain('Review my inputs')
  })

  it('renders engine output, unavailable metrics, signed losses, zero and unrecovered costs distinctly', () => {
    const engine: SolarAnalysis = {
      ...example, source: 'engine', monthlySavingsRm: 0, annualSavingsRm: -10, monthlyBillAfterRm: null,
      billReductionPct: 0, payback: { status: 'not-reached' }, projection: [], warnings: ['Unverified billing input'],
    }
    const html = renderState({ status: 'ready', analysis: engine })
    for (const value of ['Engine-calculated estimates', 'RM 0', 'RM -10', 'Unavailable', 'No payback within the modeled period', 'Unverified billing input']) {
      expect(html).toContain(value)
    }
    expect(html).not.toContain(DEMO_LABEL)
  })

  it('distinguishes loading, unavailable and failed requests from ready results', async () => {
    const failed = await requestAnalysis(async () => { throw new Error('Private provider error') }, values)
    const unavailable = await requestAnalysis(async () => null, values)
    const engine = { ...example, source: 'engine' as const }
    expect(await requestAnalysis(async () => engine, values)).toEqual({ status: 'ready', analysis: engine })
    expect(failed).toEqual({ status: 'error' })
    expect(unavailable).toEqual({ status: 'unavailable' })
    for (const state of [failed, unavailable, { status: 'loading' } as const]) {
      const html = renderState(state)
      expect(html).not.toMatch(/Private provider error|Illustrative Results Only|metric-value/)
    }
    expect(renderState(failed)).toContain('Try again')
    expect(renderState(unavailable)).toContain('Analysis unavailable')
  })

  it('shows solar loading and calculation stages and keeps financial cards hidden until success', () => {
    for (const [stage, heading] of [['loading-solar', 'Loading hourly solar data'], ['calculating', 'Calculating your household estimate']] as const) {
      const html = renderState({ status: 'loading', stage })
      expect(html).toContain(heading)
      expect(html).toContain('aria-busy="true"')
      expect(html).not.toMatch(/metric-value|Try again/)
    }
    for (const [code, heading] of [
      ['api-unavailable', 'Solar data is unavailable'], ['missing-input', 'More information is needed'],
      ['invalid-result', 'Calculation result unavailable'], ['engine-unavailable', 'Calculation engine unavailable'],
      ['calculation-failed', 'The analysis could not be completed'],
    ] as const) {
      const html = renderState({ status: 'error', code })
      expect(html).toContain(heading)
      expect(html).toContain(code === 'missing-input' ? 'Review my inputs' : 'Try again')
      expect(html).not.toMatch(/metric-value|Illustrative Results Only/)
    }
  })

  it('starts a fresh, independent calculator session', () => {
    const session = createCalculatorSession()
    session.values.location = 'Selangor'
    expect(createCalculatorSession()).toEqual({ values: emptyCalculatorForm, step: 1, submitted: false })
  })
})
