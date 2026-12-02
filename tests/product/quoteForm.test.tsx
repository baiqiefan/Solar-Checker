import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import QuoteForm from '../../src/components/QuoteForm'
import QuoteUpload from '../../src/components/QuoteUpload'
import { emptyQuote, quoteNumber, validateQuote } from '../../src/lib/quoteForm'

const minimal = { ...emptyQuote, installerName: 'Example company', systemKwp: '5.5', totalRm: '19,950.00' }

describe('manual quotation entry', () => {
  it('requires only the installer, DC capacity and total price', () => {
    expect(Object.keys(validateQuote(emptyQuote))).toEqual(['installerName', 'systemKwp', 'totalRm'])
    expect(validateQuote(minimal)).toEqual({})
    expect(validateQuote({ ...minimal, installerName: '   ' })).toHaveProperty('installerName')
  })

  it('accepts optional terms, a valid leap day, fractional kWh, and known zeros', () => {
    expect(validateQuote({ ...minimal, reference: 'Q-21', quoteDate: '2024-02-29', panelCount: '10', panelWp: '550.5',
      batteryIncluded: 'yes', batteryKwh: '.75', monthlySavingsRm: '0', annualSavingsRm: '0', otherFeesRm: '0',
      annualMaintenanceRm: '0', inverterWarrantyYears: '0', maintenanceIncluded: 'no', taxesIncluded: 'yes' })).toEqual({})
  })

  it('rejects negative costs, non-integer panel counts, impossible dates, and unsupported choices', () => {
    const errors = validateQuote({ ...minimal, panelCount: '5.5', panelWp: '5.25', totalRm: '-1', quoteDate: '2025-02-29', taxesIncluded: 'maybe' })
    for (const field of ['panelCount', 'totalRm', 'quoteDate', 'taxesIncluded']) expect(errors).toHaveProperty(field)
    expect(validateQuote({ ...minimal, systemKwp: '0', totalRm: '0', paybackYears: '0' })).toMatchObject({
      systemKwp: expect.any(String), totalRm: expect.any(String), paybackYears: expect.any(String),
    })
  })

  it('checks battery capacity only when applicable', () => {
    expect(validateQuote({ ...minimal, batteryIncluded: 'yes', batteryKwh: '-2' })).toHaveProperty('batteryKwh')
    expect(validateQuote({ ...minimal, batteryIncluded: 'no', batteryKwh: '-2' })).toEqual({})
    expect(validateQuote({ ...minimal, batteryIncluded: 'yes' })).toEqual({})
  })

  it('parses quoted amounts without inventing missing or malformed values', () => {
    for (const value of ['', ' ', '-1', '1,23', '5kW', 'NaN', 'Infinity', '1e2', '2.3.4', '9'.repeat(310)]) {
      expect(quoteNumber(value)).toBeNull()
    }
    expect(quoteNumber('0')).toBe(0)
    expect(quoteNumber('10,020.50')).toBe(10020.5)
  })

  it('shows every entry field, progressively discloses options and provides a submit action', () => {
    const html = renderToStaticMarkup(<QuoteForm values={minimal} onChange={() => {}} onSubmit={() => {}} />)
    for (const name of Object.keys(emptyQuote)) expect(html).toContain('name="' + name + '"')
    expect(html.match(/data-quote-group=/g)).toHaveLength(5)
    expect(html).toContain('type="submit"')
    expect(html).toContain('Generate quotation review')
    expect(renderToStaticMarkup(<QuoteForm values={{ ...minimal, batteryIncluded: 'no' }} onChange={() => {}} onSubmit={() => {}} />)).not.toContain('name="batteryKwh"')
  })

  it('marks PDF and image extraction unavailable and disables file selection', () => {
    const html = renderToStaticMarkup(<QuoteUpload />)
    expect(html).toContain('Phase 6')
    expect(html).toContain('application/pdf,image/*')
    expect(html).toMatch(/<input[^>]*type="file"[^>]*disabled/)
  })
})
