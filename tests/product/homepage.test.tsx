import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import App from '../../src/App'
import QuoteCheckerPage from '../../src/pages/QuoteCheckerPage'

describe('product navigation', () => {
  it('links both homepage actions and provides the three-step guide', () => {
    const html = renderToStaticMarkup(<App />)
    expect(html).toContain('Know Your Real <span>Solar Savings.</span>')
    expect(html).toMatch(/href="#calculator"[^>]*>[\s\S]*?Check My Solar Savings/)
    expect(html).toMatch(/href="#quote-checker"[^>]*>[\s\S]*?Review My Solar Quote/)
    expect(html).toContain('href="#how-it-works"')
    expect(html).toContain('id="how-it-works"')
    expect(html).toContain('Explore the results')
  })

  it('explains document review availability and links to manual entry', () => {
    const html = renderToStaticMarkup(<QuoteCheckerPage />)
    expect(html).toContain('href="#quote-entry"')
    expect(html).toContain('href="#quote-import"')
    expect(html).toContain('Read a quotation PDF')
  })
})
