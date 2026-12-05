import { quoteNumber } from './quoteForm.js'

export type MonthSource = 'bill' | 'average' | 'estimate' | 'example'

/** Product-only context for the reviewer. The calculation contract still receives numeric inputs. */
export interface InputProvenance {
  monthSources?: MonthSource[]
  example?: boolean
  phaseAssumed?: boolean
  tiltAssumed?: boolean
  bearingAssumed?: boolean
}

// Editable strings preserve partial entries and the units shown on the form.
export interface CalculatorFormValues {
  latitude: string
  longitude: string
  tiltDeg: string
  azimuthDeg: string
  phase: '' | 'single' | 'three' | 'unknown'
  inverterKwac: string
  airconNightHours: string
  includeRebate: '' | 'yes' | 'no'
  monthlyKwh: string[]
  location: string
  monthlyBillMyr: string
  monthlyUsageKwh: string
  daytimeUsage: '' | 'low' | 'medium' | 'high'
  quotedSystemSizeKwp: string
  quotedPriceMyr: string
  claimedMonthlySavingsMyr: string
  claimedPaybackYears: string
  claimRebateRm: string
  provenance?: InputProvenance
}

export const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export const emptyCalculatorForm: CalculatorFormValues = {
  location: '', latitude: '', longitude: '', tiltDeg: '', azimuthDeg: '', phase: '', inverterKwac: '',
  airconNightHours: '', includeRebate: '', monthlyKwh: months.map(() => ''),
  monthlyBillMyr: '',
  monthlyUsageKwh: '',
  daytimeUsage: '',
  quotedSystemSizeKwp: '',
  quotedPriceMyr: '',
  claimedMonthlySavingsMyr: '',
  claimedPaybackYears: '', claimRebateRm: '',
}

export const locations = [
  'Johor', 'Kedah', 'Kelantan', 'Kuala Lumpur', 'Labuan', 'Melaka', 'Negeri Sembilan',
  'Pahang', 'Penang', 'Perak', 'Perlis', 'Putrajaya', 'Sabah', 'Sarawak', 'Selangor', 'Terengganu',
]

export function supportsCalculatorLocation(state: string) {
  return locations.includes(state) && !['Sabah', 'Sarawak', 'Labuan'].includes(state)
}

export const usageOptions = [
  { value: 'low', title: 'Out on weekdays', description: 'The household is usually out during weekday working hours.' },
  { value: 'medium', title: 'Work from home', description: 'Someone works from home during the week.' },
  { value: 'high', title: 'Home throughout the day', description: 'Someone is usually at home every day.' },
] as const

type StringField = Exclude<keyof CalculatorFormValues, 'monthlyKwh' | 'provenance'>
export type FormErrors = Partial<Record<StringField | `month${number}`, string>>

function amountError(value: string, required: boolean, allowZero: boolean): string | undefined {
  const text = value.trim()
  if (!text) return required ? 'Enter an amount to continue.' : undefined
  const amount = quoteNumber(text)
  if (amount === null) {
    return 'Enter a positive number' + (allowZero ? ' or zero.' : '.')
  }
  if (!allowZero && amount === 0) return 'Enter a value greater than zero.'
  return undefined
}

type Translate = (key: string, values?: Record<string, string | number>) => string

export function validateCalculatorStep(step: number, values: CalculatorFormValues, translate?: Translate): FormErrors {
  const t: Translate = translate ?? ((key, replacements = {}) =>
    key.replace(/\{(\w+)\}/g, (match, name: string) => String(replacements[name] ?? match)))
  const errors: FormErrors = {}

  function checkAmount(key: StringField, required: boolean, allowZero: boolean) {
    const message = amountError(values[key], required, allowZero)
    if (message) errors[key] = t(message)
  }

  function checkRange(key: StringField, min: number, max: number, exclusiveMax = false) {
    checkAmount(key, true, true)
    if (errors[key]) return
    const n = Number(values[key].replaceAll(',', ''))
    if (n < min || (exclusiveMax ? n >= max : n > max)) {
      errors[key] = t(exclusiveMax ? 'Enter a value from {min} to below {max}.' : 'Enter a value from {min} to {max}.', { min, max })
    }
  }

  if (step === 1) {
    if (!locations.includes(values.location)) errors.location = t('Choose your state or federal territory.')
    else if (!supportsCalculatorLocation(values.location)) errors.location = t('This model covers Peninsular Malaysia. You can still check a quotation manually.')
    checkRange('latitude', 0.5, 7.6)
    checkRange('longitude', 99.5, 106)
    checkAmount('monthlyBillMyr', false, true)
    for (let i = 0; i < months.length; i++) {
      const issue = amountError(values.monthlyKwh?.[i] ?? '', true, true)
      if (issue) errors[`month${i}`] = t('Enter kWh used in {month}.', { month: t(months[i]) })
    }
  } else if (step === 2) {
    if (!['single', 'three'].includes(values.phase)) {
      errors.phase = t(values.phase === 'unknown' ? 'Confirm the supply or choose an assumption to continue.' : 'Choose the electricity supply phase.')
    }
    checkRange('airconNightHours', 0, 12)
    if (!usageOptions.some(({ value }) => value === values.daytimeUsage)) {
      errors.daytimeUsage = t('Choose the option that best describes your household.')
    }
  } else if (step === 3) {
    checkAmount('quotedSystemSizeKwp', true, false)
    checkAmount('quotedPriceMyr', true, false)
    checkAmount('inverterKwac', false, false)
    checkRange('tiltDeg', 0, 90)
    checkRange('azimuthDeg', 0, 360, true)
    if (!['yes', 'no'].includes(values.includeRebate)) errors.includeRebate = t('Choose how to model the rebate.')
    checkAmount('claimedMonthlySavingsMyr', false, true)
    checkAmount('claimedPaybackYears', false, false)
    checkAmount('claimRebateRm', false, true)
    const price = quoteNumber(values.quotedPriceMyr)
    if (price !== null && (quoteNumber(values.claimRebateRm) ?? 0) > price) {
      errors.claimRebateRm = t('The stated rebate cannot exceed the installation price.')
    }
  }
  return errors
}
