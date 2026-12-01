import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { emptyCalculatorForm } from '../../src/lib/calculatorForm'
import { getDemoResults } from '../../src/lib/mockSolarAdapter'
import ResultsPage from '../../src/pages/ResultsPage'

describe('illustrative results dashboard', () => {
  it('returns the same figures for different household and quotation inputs', () => {
    const first = getDemoResults(emptyCalculatorForm)
    const second = getDemoResults({
      ...emptyCalculatorForm,
      monthlyBillMyr: '980',
      quotedSystemSizeKwp: '14',
      quotedPriceMyr: '25000',
    })
    expect(second).toEqual(first)
  })

  it('labels every card and chart and exposes comparison values as text', () => {
    const results = getDemoResults(emptyCalculatorForm)
    const html = renderToStaticMarkup(<ResultsPage results={results} onReview={() => {}} />)
    const cards = html.match(/<article\b[^>]*>[\s\S]*?<\/article>/g) ?? []
    expect(cards).toHaveLength(4)
    const label = 'Demo Data — Illustrative Results Only'
    for (const card of cards) expect(card).toContain(label)
    const figure = html.match(/<figure\b[^>]*>[\s\S]*?<\/figure>/)?.[0] ?? ''
    expect(figure).toContain(label)
    expect(figure).toContain('<dt>Before solar</dt><dd>RM 320</dd>')
    expect(figure).toContain('<dt>After solar</dt><dd>RM 140</dd>')
    expect(html).toContain('Review my inputs')
  })
})
