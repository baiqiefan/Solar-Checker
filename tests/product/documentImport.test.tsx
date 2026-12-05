import { renderToStaticMarkup } from 'react-dom/server'
import { PreferencesProvider } from '../../src/lib/i18n'
import { describe, expect, it, vi } from 'vitest'
import DocumentImport, { canExtract } from '../../src/components/DocumentImport'
import { DocumentReview, type DocumentFormTarget } from '../../src/components/DocumentReview'
import { emptyCalculatorForm } from '../../src/lib/calculatorForm'
import { emptyQuote } from '../../src/lib/quoteForm'
import type { ExtractionField } from '../../src/lib/documentExtraction'

const samplePages = [{page: 1, text: 'Quotation: Solar array 4.5 kWp'}]
const field = (id: string, value: string, unit: string): ExtractionField =>
  ({id, value, unit, page: 1, evidence: 'Printed ' + value + ' ' + unit, status: 'extracted'})

function quoteTarget(overrides = {}): DocumentFormTarget {
  return {type: 'quote', current: {...emptyQuote, ...overrides}, onConfirm: vi.fn()}
}

function useBox(markup: string, label: string) {
  return markup.match(/<input type="checkbox"[^>]*>/g)?.find(el => el.includes('aria-label="Use ' + label + '"')) ?? ''
}

describe('document import and explicit review', () => {
  it('offers local PDF selection, limits, document categories and manual entry', () => {
    const html = renderToStaticMarkup(<DocumentImport {...quoteTarget()} />)
    expect(html).toContain('Browse files')
    expect(html).toContain('.pdf,application/pdf')
    expect(html).toContain('Up to 5 MB and 6 pages')
    expect(html).toContain('TNB electricity bill')
    expect(html).toContain('Solar installation quotation')
    expect(html).toContain('Continue with manual entry')
    expect(html).not.toContain('Confirm &amp; Use This Information')
  })

  it('only enables sending approved, nonblank text once a local document is ready', () => {
    expect(canExtract('selected', false, samplePages)).toBe(false)
    expect(canExtract('reading', true, samplePages)).toBe(false)
    expect(canExtract('extracting', true, samplePages)).toBe(false)
    expect(canExtract('selected', true, [{page: 1, text: '  '}])).toBe(false)
    expect(canExtract('selected', true, [{page: 1, text: 'x'.repeat(16001)}])).toBe(false)
    expect(canExtract('selected', true, samplePages)).toBe(true)
  })

  it('shows evidence and existing conflicting values and waits for confirmation', () => {
    const target = quoteTarget({systemKwp: '6'})
    const html = renderToStaticMarkup(<DocumentReview target={target} result={{
      documentType: 'quote', packages: [{label: 'Roof', fields: [field('systemKwp','4.5','kWp'), field('totalRm','18000','RM')]}],
    }} />)
    expect(html).toContain('Review Your Extracted Information')
    expect(html).toContain('Confirm &amp; Use This Information')
    expect(html).toMatch(/Current form value: <strong>6<\/strong>/)
    expect(html).toContain('Printed 4.5 kWp')
    expect(useBox(html, 'Solar array DC capacity')).not.toContain('checked')
    expect(useBox(html, 'Total quoted price')).toContain('checked')
    expect(target.onConfirm).not.toHaveBeenCalled()
  })

  it('shows the conflicting bill reading for the actual month and excludes the payable amount from selection', () => {
    const html = renderToStaticMarkup(<DocumentReview target={{type: 'bill',
      current: {...emptyCalculatorForm, monthlyKwh: Array.from({length: 12}, (_, i) => i === 8 ? '611' : '')},
      onConfirm: () => {} }} result={{documentType: 'bill', packages: [{label: 'Bill', fields: [
        field('currentKwh', '500', 'kWh'), field('billingMonth', '2026-09', 'YYYY-MM'), field('totalPayableRm','250','RM'),
      ]} ]}} />)
    expect(html).toContain('Current form value for 2026-09: <strong>611</strong>')
    expect(useBox(html, 'Current-period electricity consumption')).not.toContain('checked')
    expect(useBox(html, 'Total amount payable')).toBe('')
  })

  it.each([
    ['zh', '导入太阳能安装报价单', '核对提取的资料', '第 1 页'],
    ['ms', 'Import sebut harga solar', 'Semak maklumat yang diekstrak', 'Halaman 1'],
  ])('renders the %s document flow and keeps user data and source text verbatim', (language, title, reviewTitle, evidencePage) => {
    vi.stubGlobal('window', { localStorage: { getItem: (key: string) => key === 'solar-checker:language' ? language : null } })
    try {
      const target = quoteTarget({ installerName: 'Check source' })
      const result = {
        documentType: 'quote' as const,
        packages: [{ label: 'Printed offer', fields: [{ ...field('installerName', 'Missing', ''), evidence: 'Printed installer: Missing' }] }],
      }
      const markup = renderToStaticMarkup(<PreferencesProvider><DocumentImport {...target} /><DocumentReview target={target} result={result} /></PreferencesProvider>)
      expect(markup).toContain(title)
      expect(markup).toContain(reviewTitle)
      expect(markup).toContain(evidencePage)
      expect(markup).toContain('Printed installer: Missing')
      expect(markup).toContain('value="Missing"')
      expect(markup).toContain('<strong>Check source</strong>')
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('requires selecting a package before showing an editable quote or a confirmation action', () => {
    const html = renderToStaticMarkup(<DocumentReview target={quoteTarget()} result={{documentType:'quote', packages:[
      {label:'North roof', fields:[field('totalRm','20000','RM')]}, {label:'South roof', fields:[field('totalRm','26000','RM')]},
    ]}} />)
    expect(html).toContain('Select a package')
    expect(html).toContain('North roof')
    expect(html).toContain('South roof')
    expect(html).not.toContain('Confirm &amp; Use This Information')
    expect(html).not.toContain('20000')
    expect(html).not.toContain('26000')
  })
})
