import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import App from '../../src/App'

describe('Solar-Checker homepage', () => {
  it('renders the brand and identifies the calculator as in development', () => {
    const html = renderToStaticMarkup(<App />)
    expect(html).toContain('Solar-Checker')
    expect(html).toContain('Solar Calculator</h2>')
    expect(html).toContain('The calculator is in development')
  })
})
