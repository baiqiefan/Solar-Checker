import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import BillComparisonChart from '../../src/charts/BillComparisonChart'
import EnergyBreakdown from '../../src/charts/EnergyBreakdown'
import PaybackProjection from '../../src/charts/PaybackProjection'
import { emptyCalculatorForm } from '../../src/lib/calculatorForm'
import { getDemoResults } from '../../src/lib/mockSolarAdapter'
import { DEMO_LABEL, formatMoney, type SolarAnalysis } from '../../src/lib/solarAnalysis'

const demo = getDemoResults(emptyCalculatorForm)

describe('financial and energy charts', () => {
  it('renders the same three bill figures as the provider and labels each demo chart', () => {
    const bill = renderToStaticMarkup(<BillComparisonChart analysis={demo} />)
    expect(bill).toContain(formatMoney(demo.monthlyBillBeforeRm))
    expect(bill).toContain(formatMoney(demo.monthlyBillAfterRm))
    expect(bill).toContain(formatMoney(demo.monthlySavingsRm))
    for (const Chart of [BillComparisonChart, PaybackProjection, EnergyBreakdown]) {
      expect(renderToStaticMarkup(<Chart analysis={demo} />)).toContain(DEMO_LABEL)
    }
  })

  it('offers the available time horizons and displays gross savings separately from net cash flow', () => {
    const html = renderToStaticMarkup(<PaybackProjection analysis={demo} />)
    for (const year of [5, 10, 20, 25]) expect(html).toContain('aria-label="' + year + ' years"')
    const end = demo.projection.at(-1)!
    expect(html).toContain('Gross savings at year ' + end.year)
    expect(html).toContain(formatMoney(end.grossSavingsRm))
    expect(html).toContain(formatMoney(end.netCashFlowRm))
    expect(html).toContain(formatMoney(demo.initialCostRm))
    expect(html).toContain('Estimated break-even in year 8.')
  })

  it('keeps zero, losses and missing values distinct', () => {
    const analysis: SolarAnalysis = { ...demo, source: 'engine', monthlyBillBeforeRm: 0, monthlyBillAfterRm: null, monthlySavingsRm: -40 }
    const html = renderToStaticMarkup(<BillComparisonChart analysis={analysis} />)
    expect(html).toContain(formatMoney(0))
    expect(html).toContain(formatMoney(-40))
    expect(html).toContain('Unavailable')
    expect(html).not.toContain(DEMO_LABEL)
  })

  it('does not construct a timeline, horizon or break-even from incomplete data', () => {
    const missing: SolarAnalysis = { ...demo, projection: [], payback: { status: 'unavailable' } }
    const html = renderToStaticMarkup(<PaybackProjection analysis={missing} />)
    expect(html).toContain('Year-by-year cash flow is unavailable')
    expect(html).toContain('Break-even estimate unavailable.')
    expect(html).not.toContain('aria-pressed')
    const noPayback: SolarAnalysis = { ...demo, payback: { status: 'not-reached' } }
    expect(renderToStaticMarkup(<PaybackProjection analysis={noPayback} />)).toContain('No payback within the modeled period')
  })

  it('renders full-horizon engine returns with missing IRR and unrecovered discounted payback', () => {
    const analysis: SolarAnalysis = { ...demo, source: 'engine', modeledYears: 25, npvRm: -1200, irrPct: null, discountedPaybackYears: null }
    const html = renderToStaticMarkup(<PaybackProjection analysis={analysis} />)
    expect(html).toContain('Full 25-year financial analysis')
    expect(html).toContain('Net present value</dt><dd>RM -1,200')
    expect(html).toContain('Internal rate of return</dt><dd>Unavailable')
    expect(html).toContain('Discounted payback</dt><dd>No payback within the modeled period')
  })

  it('keeps complementary solar shares visible for independent hourly sums and excludes imports', () => {
    const energy = { generationKwh: 9999.99999999, selfConsumedKwh: 5750.25, exportedKwh: 4249.75, importedKwh: 851 }
    const html = renderToStaticMarkup(<EnergyBreakdown analysis={{ ...demo, source: 'engine', energy }} />)
    expect(html).toContain('58% used at home · 42% exported')
    expect(html).toContain('851 kWh')
    expect(html).not.toContain('solar split is unavailable')
    const zero = renderToStaticMarkup(<EnergyBreakdown analysis={{ ...demo, energy: { ...energy, generationKwh: 0, selfConsumedKwh: 0, exportedKwh: 0 } }} />)
    expect(zero).not.toContain('% exported')
  })

  it('shows grid imports separately even when the solar split is unavailable', () => {
    const analysis: SolarAnalysis = { ...demo, energy: { generationKwh: null, selfConsumedKwh: 0, exportedKwh: null, importedKwh: 375 } }
    const html = renderToStaticMarkup(<EnergyBreakdown analysis={analysis} />)
    expect(html).toContain('Unavailable')
    expect(html).toContain('0 kWh')
    expect(html).toContain('375 kWh')
    expect(html).not.toContain('class="energy-split"')
  })

  it('only draws a solar split when the parts reconcile with the generation total', () => {
    expect(renderToStaticMarkup(<EnergyBreakdown analysis={demo} />)).toContain('class="energy-split"')
    const invalid = { ...demo, energy: { ...demo.energy, generationKwh: 1, selfConsumedKwh: 1, exportedKwh: 1 } }
    expect(renderToStaticMarkup(<EnergyBreakdown analysis={invalid} />)).toContain('The solar split is unavailable')
  })
})
