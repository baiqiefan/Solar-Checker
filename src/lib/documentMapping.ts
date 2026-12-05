import { changeMonth, monthSource } from './smartInputs'
import { matchedTown } from './malaysiaTowns'
import type { CalculatorFormValues } from './calculatorForm'
import { fieldDefinitions, validFieldValue, type DocumentType } from './documentExtraction'
import { emptyQuote, validateQuote, type QuoteValues } from './quoteForm'

export class DocumentFieldError extends Error {
  constructor(readonly label: string) { super('Check the reviewed value for ' + label + '.') }
}

function validateSelection(type: DocumentType, selected: Record<string, string>) {
  const defs = fieldDefinitions(type)
  for (const [id, value] of Object.entries(selected)) {
    const def = defs.find(d => d.id === id)
    if (!def || typeof value !== 'string' || !validFieldValue(def, value.trim())) throw new DocumentFieldError(def?.label ?? 'the selected field')
  }
}

export function buildBillPatch(values: CalculatorFormValues, selected: Record<string, string>): Partial<CalculatorFormValues> {
  validateSelection('bill', selected)
  const patch: Partial<CalculatorFormValues> = {}
  if (selected.location) {
    patch.location = selected.location.trim()
    if (patch.location !== values.location && matchedTown(values)) {
      patch.latitude = ''
      patch.longitude = ''
    }
  }
  if (!selected.currentKwh && !selected.currentChargesRm) return patch
  const {periodStart, periodEnd, billingMonth} = selected
  if (!periodStart || !periodEnd || !billingMonth) throw new Error('Confirm the billing month and both period dates to use current charges or consumption.')
  const days = (Date.parse(periodEnd) - Date.parse(periodStart)) / 86_400_000 + 1
  if (days < 27 || days > 32 || (selected.billingDays && Number(selected.billingDays) !== days) || !periodEnd.startsWith(billingMonth + '-')) {
    throw new Error('These dates do not describe one normal monthly bill ending in the confirmed billing month. Enter the readings manually.')
  }
  if (selected.currentChargesRm) patch.monthlyBillMyr = selected.currentChargesRm.trim()
  if (selected.currentKwh) {
    const monthIndex = Number(billingMonth.slice(5)) - 1
    const updated = changeMonth(values, monthIndex, selected.currentKwh.trim(), true)
    patch.monthlyKwh = updated.monthlyKwh
    if (monthSource(values, monthIndex) !== 'bill') patch.provenance = updated.provenance
  }
  return patch
}

export function buildQuotePatch(values: QuoteValues, selected: Record<string, string>): Partial<QuoteValues> {
  validateSelection('quote', selected)
  const patch: Partial<QuoteValues> = {}
  for (const [id, value] of Object.entries(selected)) {
    if (Object.hasOwn(emptyQuote, id)) patch[id as keyof QuoteValues] = value.trim()
  }
  const combined = {...values, ...patch}
  if (patch.batteryKwh && combined.batteryIncluded === 'no') throw new Error('Review the battery inclusion and capacity together.')
  const errors = validateQuote(combined)
  for (const key of Object.keys(patch) as (keyof QuoteValues)[]) {
    if (errors[key]) throw new Error(errors[key])
  }
  return patch
}
