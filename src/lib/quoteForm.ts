export const emptyQuote = {
  installerName: '',
  reference: '',
  quoteDate: '',
  systemKwp: '',
  panelCount: '',
  panelWp: '',
  panelBrand: '',
  inverter: '',
  batteryIncluded: 'unknown',
  batteryKwh: '',
  totalRm: '',
  panelCostRm: '',
  inverterCostRm: '',
  labourCostRm: '',
  batteryCostRm: '',
  otherFeesRm: '',
  taxesIncluded: 'unknown',
  monthlySavingsRm: '',
  annualSavingsRm: '',
  claimRebateRm: '',
  paybackYears: '',
  annualGenerationKwh: '',
  productWarrantyYears: '',
  performanceWarrantyYears: '',
  inverterWarrantyYears: '',
  workmanshipWarrantyYears: '',
  maintenanceIncluded: 'unknown',
  annualMaintenanceRm: '',
}

export type QuoteValues = typeof emptyQuote
export type QuoteErrors = Partial<Record<keyof QuoteValues, string>>

/** Accept plain decimals or correctly grouped thousands, preserving a stated zero. */
export function quoteNumber(text: string): number | null {
  const trimmed = text.trim()
  if (!/^(?:(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?|\.\d+)$/.test(trimmed)) return null
  const value = Number(trimmed.replaceAll(',', ''))
  return Number.isFinite(value) && value <= Number.MAX_SAFE_INTEGER ? value : null
}

const requiredAmounts = ['systemKwp', 'totalRm'] as const
const positiveAmounts = new Set<keyof QuoteValues>([...requiredAmounts, 'panelCount', 'panelWp', 'batteryKwh', 'paybackYears'])
const numericFields = [
  ...requiredAmounts, 'panelCount', 'panelWp', 'batteryKwh', 'panelCostRm', 'inverterCostRm',
  'labourCostRm', 'batteryCostRm', 'otherFeesRm', 'monthlySavingsRm', 'annualSavingsRm', 'claimRebateRm',
  'paybackYears', 'annualGenerationKwh', 'productWarrantyYears', 'performanceWarrantyYears',
  'inverterWarrantyYears', 'workmanshipWarrantyYears', 'annualMaintenanceRm',
] as const

function isValidDate(text: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false
  const date = new Date(text + 'T00:00:00Z')
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === text
}

export function validateQuote(values: QuoteValues): QuoteErrors {
  const errors: QuoteErrors = {}
  if (!values.installerName.trim()) errors.installerName = 'Enter the installation company’s name.'
  if (values.quoteDate && !isValidDate(values.quoteDate)) errors.quoteDate = 'Choose a valid quotation date.'
  for (const name of requiredAmounts) {
    if (!values[name].trim()) errors[name] = name === 'systemKwp' ? 'Enter the system capacity in kWp.' : 'Enter the total installation price in RM.'
  }
  for (const name of numericFields) {
    if (!values[name].trim() || (name === 'batteryKwh' && values.batteryIncluded === 'no')) continue
    const number = quoteNumber(values[name])
    if (number === null) {
      errors[name] = 'Enter a valid non-negative number. Use commas only to group thousands.'
    } else if (positiveAmounts.has(name) && number === 0) {
      errors[name] = 'Enter a value greater than zero.'
    } else if (name === 'panelCount' && !Number.isInteger(number)) {
      errors[name] = 'Enter a whole number.'
    }
  }
  if ((quoteNumber(values.claimRebateRm) ?? 0) > (quoteNumber(values.totalRm) ?? Infinity)) {
    errors.claimRebateRm = 'The stated rebate cannot exceed the installation price.'
  }
  for (const name of ['batteryIncluded', 'taxesIncluded', 'maintenanceIncluded'] as const) {
    if (!['yes', 'no', 'unknown'].includes(values[name])) errors[name] = 'Choose Yes, No or Unknown.'
  }
  return errors
}
