// Editable UI values preserve partial entries. Dev A and Dev B will review the engine contract separately.
export interface CalculatorFormValues {
  location: string
  monthlyBillMyr: string
  monthlyUsageKwh: string
  daytimeUsage: '' | 'low' | 'medium' | 'high'
  quotedSystemSizeKwp: string
  quotedPriceMyr: string
  claimedMonthlySavingsMyr: string
  claimedPaybackYears: string
}

export const emptyCalculatorForm: CalculatorFormValues = {
  location: '',
  monthlyBillMyr: '',
  monthlyUsageKwh: '',
  daytimeUsage: '',
  quotedSystemSizeKwp: '',
  quotedPriceMyr: '',
  claimedMonthlySavingsMyr: '',
  claimedPaybackYears: '',
}

export const locations = [
  'Johor', 'Kedah', 'Kelantan', 'Kuala Lumpur', 'Labuan', 'Melaka', 'Negeri Sembilan',
  'Pahang', 'Penang', 'Perak', 'Perlis', 'Putrajaya', 'Sabah', 'Sarawak', 'Selangor', 'Terengganu',
]

export const usageOptions = [
  { value: 'low', title: 'Low', description: 'Usually nobody is home during the day.' },
  { value: 'medium', title: 'Medium', description: 'Some appliances are used during the day.' },
  { value: 'high', title: 'High', description: 'Someone is usually home and appliances run throughout the day.' },
] as const

export type FormErrors = Partial<Record<keyof CalculatorFormValues, string>>

function amountError(value: string, required: boolean, allowZero: boolean): string | undefined {
  const text = value.trim()
  if (!text) return required ? 'Enter an amount to continue.' : undefined
  const decimal = /^(?:(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?|\.\d+)$/
  const amount = Number(text.replaceAll(',', ''))
  if (!decimal.test(text) || !Number.isFinite(amount)) {
    return 'Enter a positive number' + (allowZero ? ' or zero.' : '.')
  }
  if (!allowZero && amount === 0) return 'Enter a value greater than zero.'
  return undefined
}

export function validateCalculatorStep(step: number, values: CalculatorFormValues): FormErrors {
  const errors: FormErrors = {}

  function checkAmount(key: keyof CalculatorFormValues, required: boolean, allowZero: boolean) {
    const message = amountError(values[key], required, allowZero)
    if (message) errors[key] = message
  }

  if (step === 1) {
    if (!locations.includes(values.location)) errors.location = 'Choose your state or federal territory.'
    checkAmount('monthlyBillMyr', true, true)
    checkAmount('monthlyUsageKwh', false, true)
  } else if (step === 2) {
    if (!usageOptions.some(({ value }) => value === values.daytimeUsage)) {
      errors.daytimeUsage = 'Choose the option that best describes your household.'
    }
  } else if (step === 3) {
    checkAmount('quotedSystemSizeKwp', true, false)
    checkAmount('quotedPriceMyr', true, false)
    checkAmount('claimedMonthlySavingsMyr', false, true)
    checkAmount('claimedPaybackYears', false, false)
  }
  return errors
}
