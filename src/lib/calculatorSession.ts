import { emptyCalculatorForm, validateCalculatorStep } from './calculatorForm'
import { restoreProvenance } from './smartInputs'
import type { CalculatorFormValues } from './calculatorForm'

const storageKey = 'solar-checker:calculator:v1'

export interface CalculatorSession {
  values: CalculatorFormValues
  step: number
  submitted: boolean
}

export function createCalculatorSession(): CalculatorSession {
  return { values: { ...emptyCalculatorForm, monthlyKwh: [...emptyCalculatorForm.monthlyKwh] }, step: 1, submitted: false }
}

export function readCalculatorSession(): CalculatorSession {
  try {
    return restoreCalculatorSession(JSON.parse(window.sessionStorage.getItem(storageKey) ?? 'null'))
  } catch {
    return createCalculatorSession()
  }
}

export function restoreCalculatorSession(raw: unknown): CalculatorSession {
  const initial = createCalculatorSession()
  try {
    const stored = raw as { values?: Record<string, unknown>; step: number; submitted: boolean } | null
    if (!stored?.values) return initial
    const values = initial.values
    const source = stored.values
    for (const key of Object.keys(values) as Exclude<keyof CalculatorFormValues, 'provenance'>[]) {
      const value = source[key]
      if (key === 'monthlyKwh') {
        if (Array.isArray(value) && value.length === 12) values.monthlyKwh = value.map(v => typeof v === 'string' ? v : '')
      } else if (key === 'daytimeUsage') {
        // Older low/medium/high answers used different descriptions.
        if (Array.isArray(source.monthlyKwh) && (value === 'low' || value === 'medium' || value === 'high')) values[key] = value
      } else if (key === 'phase') {
        if (value === 'single' || value === 'three' || value === 'unknown') values[key] = value
      } else if (key === 'includeRebate') {
        if (value === 'yes' || value === 'no') values[key] = value
      } else if (typeof value === 'string') values[key] = value
    }
    const provenance = restoreProvenance(source.provenance)
    if (provenance) values.provenance = provenance
    const firstInvalid = [1, 2, 3].find(step => Object.keys(validateCalculatorStep(step, values)).length > 0)
    const step = Number.isInteger(stored.step) ? Math.max(1, Math.min(stored.step, firstInvalid ?? 4)) : 1
    return { values, step, submitted: stored.submitted === true && firstInvalid === undefined }
  } catch {
    return createCalculatorSession()
  }
}

export function saveCalculatorSession(session: CalculatorSession) {
  try {
    window.sessionStorage.setItem(storageKey, JSON.stringify(session))
  } catch {
    // The form still works in memory when browser storage is unavailable.
  }
}
