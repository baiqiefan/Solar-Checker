import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { restoreCalculatorSession } from '../../src/lib/calculatorSession'
import CalculatorPage from '../../src/pages/CalculatorPage'
import { emptyCalculatorForm, validateCalculatorStep } from '../../src/lib/calculatorForm'
import type { CalculatorFormValues } from '../../src/lib/calculatorForm'

const completed: CalculatorFormValues = {
  ...emptyCalculatorForm, location: 'Selangor', monthlyBillMyr: '245.50', daytimeUsage: 'medium',
  latitude: '3.14', longitude: '101.69', monthlyKwh: Array(12).fill('700'), phase: 'single',
  tiltDeg: '10', azimuthDeg: '180', airconNightHours: '6', includeRebate: 'no',
  quotedSystemSizeKwp: '4.5', quotedPriceMyr: '18,000', claimedPaybackYears: '7.5',
}

describe('calculator input validation', () => {
  it('requires location, all twelve readings, usage and roof details before submission', () => {
    expect(Object.keys(validateCalculatorStep(1, emptyCalculatorForm))).toEqual(['location', 'latitude', 'longitude', ...Array.from({length: 12}, (_, i) => 'month' + i)])
    expect(Object.keys(validateCalculatorStep(2, emptyCalculatorForm))).toEqual(['phase', 'airconNightHours', 'daytimeUsage'])
    expect(Object.keys(validateCalculatorStep(3, emptyCalculatorForm))).toEqual(['quotedSystemSizeKwp', 'quotedPriceMyr', 'tiltDeg', 'azimuthDeg', 'includeRebate'])
  })

  it('accepts a complete quote with optional figures left blank', () => {
    for (const step of [1, 2, 3]) expect(validateCalculatorStep(step, completed)).toEqual({})
  })

  it.each(['NaN', '-5', '42 kWh', '1,2', '1e12', 'Infinity', '1.2.5'])('rejects invalid amount %s', (monthlyBillMyr) => {
    expect(validateCalculatorStep(1, { ...completed, monthlyBillMyr })).toHaveProperty('monthlyBillMyr')
  })

  it('checks optional figures when supplied and distinguishes zero from an empty field', () => {
    expect(validateCalculatorStep(1, { ...completed, monthlyBillMyr: '0', monthlyKwh: Array(12).fill('0') })).toEqual({})
    expect(validateCalculatorStep(1, { ...completed, monthlyKwh: ['-1', ...completed.monthlyKwh.slice(1)] })).toHaveProperty('month0')
    expect(validateCalculatorStep(3, { ...completed, quotedPriceMyr: '0' })).toHaveProperty('quotedPriceMyr')
    expect(validateCalculatorStep(3, { ...completed, claimedPaybackYears: '0' })).toHaveProperty('claimedPaybackYears')
    expect(validateCalculatorStep(3, { ...completed, claimedMonthlySavingsMyr: '-10' })).toHaveProperty('claimedMonthlySavingsMyr')
  })

  it('keeps legacy entries while requiring missing engine inputs before resubmission', () => {
    const restored = restoreCalculatorSession({values: { location: 'Selangor', monthlyBillMyr: '245.50', monthlyUsageKwh: '501',
      quotedPriceMyr: '18,000', daytimeUsage: 'medium' }, step: 4, submitted: true})
    expect(restored).toMatchObject({ step: 1, submitted: false, values: { monthlyUsageKwh: '501', quotedPriceMyr: '18,000', daytimeUsage: '' } })
    expect(restored.values.monthlyKwh).toEqual(Array(12).fill(''))
    expect(restoreCalculatorSession({values: completed, step: 4, submitted: true})).toMatchObject({step: 4, submitted: true, values: completed})
  })

  it('accepts the measured monthly reference as optional and refuses an unsupported location or roof', () => {
    expect(validateCalculatorStep(1, { ...completed, monthlyBillMyr: '' })).toEqual({})
    expect(validateCalculatorStep(1, { ...completed, location: 'Sabah' })).toHaveProperty('location')
    expect(validateCalculatorStep(2, { ...completed, airconNightHours: '12.01' })).toHaveProperty('airconNightHours')
    expect(validateCalculatorStep(3, { ...completed, azimuthDeg: '360' })).toHaveProperty('azimuthDeg')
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
    for (const text of ['Selangor', 'RM 245.50', 'Work from home', '700 kWh', 'January', 'December', '4.5 kWp', 'RM 18,000', '7.5 years', 'Calculate My Solar Savings']) {
      expect(review).toContain(text)
    }
    expect(review.match(/Not provided/g)).toHaveLength(2)
    expect(review.match(/aria-label="Edit /g)).toHaveLength(3)
  })
})
