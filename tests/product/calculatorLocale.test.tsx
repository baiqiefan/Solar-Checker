import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import CalculatorPage from '../../src/pages/CalculatorPage'
import PaybackProjection from '../../src/charts/PaybackProjection'
import { emptyCalculatorForm, validateCalculatorStep } from '../../src/lib/calculatorForm'
import { PreferencesProvider, translator } from '../../src/lib/i18n'
import { localizeEngineText } from '../../src/lib/locales/engineText'
import { getDemoResults } from '../../src/lib/mockSolarAdapter'

afterEach(() => vi.unstubAllGlobals())

describe('calculator language and financial explanations', () => {
  it.each(['zh', 'ms'] as const)('localizes form controls and validation without changing stored state codes (%s)', language => {
    const t = translator(language)
    vi.stubGlobal('window', { localStorage: { getItem: (key: string) => key.endsWith('language') ? language : null } })
    const values = { ...emptyCalculatorForm, location: 'Penang' }
    const html = renderToStaticMarkup(<PreferencesProvider>
      <CalculatorPage values={values} onChange={() => {}} step={1} onStepChange={() => {}} onCalculate={() => {}} />
    </PreferencesProvider>)
    expect(html).toContain(t('Household information'))
    expect(html).toContain(t('Read a TNB bill PDF'))
    expect(html).toContain('value="Penang" selected="">' + t('Penang'))
    expect(validateCalculatorStep(1, values, t).month0).toBe(t('Enter kWh used in {month}.', { month: t('January') }))
    expect(html).not.toContain('Select a state or federal territory')
  })

  it('preserves the supplied unit, value and dates in localized engine notes', () => {
    const t = translator('zh')
    expect(localizeEngineText('TNB domestic tariff: from 2025-07-01', t)).toBe('TNB 住宅电价：自 2025-07-01 起')
    expect(localizeEngineText('Pending verification: Minimum monthly charge', t)).toBe('待核实：每月最低收费')
    expect(localizeEngineText('7.5 RM per kW', t)).toContain('7.5 RM／kW')
    expect(localizeEngineText('Unfamiliar provider text (v2)', t)).toBe('Unfamiliar provider text (v2)')
  })

  it('describes the engine’s fixed and variable system pricing without claiming a flat price per kWp', () => {
    const example = getDemoResults(emptyCalculatorForm)
    const html = renderToStaticMarkup(<PaybackProjection analysis={{ ...example, source: 'engine', bestSizeKwp: 5.5 }} />)
    expect(html).toContain('net present value: 5.5 kWp')
    expect(html).toContain('a fixed cost and a cost per kWp')
    expect(html).not.toContain('At the quoted price per kWp')
  })
})
