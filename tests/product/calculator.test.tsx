import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import CalculatorPage from '../../src/pages/CalculatorPage'
import { emptyCalculatorForm, validateCalculatorStep } from '../../src/lib/calculatorForm'
import type { CalculatorFormValues } from '../../src/lib/calculatorForm'

const completed: CalculatorFormValues = {
  ...emptyCalculatorForm, location: 'Selangor', monthlyBillMyr: '245.50', daytimeUsage: 'medium',
  quotedSystemSizeKwp: '4.5', quotedPriceMyr: '18,000', claimedPaybackYears: '7.5',
}

describe('calculator input validation', () => {
  it('requires location, bill, usage pattern, capacity and installation price', () => {
    expect(Object.keys(validateCalculatorStep(1, emptyCalculatorForm))).toEqual(['location', 'monthlyBillMyr'])
    expect(Object.keys(validateCalculatorStep(2, emptyCalculatorForm))).toEqual(['daytimeUsage'])
    expect(Object.keys(validateCalculatorStep(3, emptyCalculatorForm))).toEqual(['quotedSystemSizeKwp', 'quotedPriceMyr'])
  })

  it('accepts a complete quote with optional figures left blank', () => {
    for (const step of [1, 2, 3]) expect(validateCalculatorStep(step, completed)).toEqual({})
  })

  it.each(['NaN', '-5', '42 kWh', '1,2', '1e12', 'Infinity', '1.2.5'])('rejects invalid amount %s', (monthlyBillMyr) => {
    expect(validateCalculatorStep(1, { ...completed, monthlyBillMyr })).toHaveProperty('monthlyBillMyr')
  })

  it('checks optional figures when supplied and distinguishes zero from an empty field', () => {
    expect(validateCalculatorStep(1, { ...completed, monthlyBillMyr: '0', monthlyUsageKwh: '0' })).toEqual({})
    expect(validateCalculatorStep(1, { ...completed, monthlyUsageKwh: '-1' })).toHaveProperty('monthlyUsageKwh')
    expect(validateCalculatorStep(3, { ...completed, quotedPriceMyr: '0' })).toHaveProperty('quotedPriceMyr')
    expect(validateCalculatorStep(3, { ...completed, claimedPaybackYears: '0' })).toHaveProperty('claimedPaybackYears')
    expect(validateCalculatorStep(3, { ...completed, claimedMonthlySavingsMyr: '-10' })).toHaveProperty('claimedMonthlySavingsMyr')
  })

  it('validates the selected location', () => {
    expect(validateCalculatorStep(1, { ...completed, location: 'Unknown' })).toHaveProperty('location')
  })
})

describe('calculator screens', () => {
  function screen(step: number) {
    return renderToStaticMarkup(
      <CalculatorPage values={completed} step={step} onChange={() => {}} onStepChange={() => {}} onCalculate={() => {}} />,
    )
  }

  it.each(['Household information', 'Electricity usage', 'Solar quotation', 'Review your answers'])('renders %s', (title) => {
    const step = ['Household information', 'Electricity usage', 'Solar quotation', 'Review your answers'].indexOf(title) + 1
    expect(screen(step)).toContain(title + '</h2>')
  })

  it('includes all review values, absent optional fields, editing actions and the calculation action', () => {
    const review = screen(4)
    for (const text of ['Selangor', 'RM 245.50', 'Medium', '4.5 kWp', 'RM 18,000', '7.5 years', 'Calculate My Solar Savings']) {
      expect(review).toContain(text)
    }
    expect(review.match(/Not provided/g)).toHaveLength(2)
    expect(review.match(/aria-label="Edit /g)).toHaveLength(3)
  })
})
