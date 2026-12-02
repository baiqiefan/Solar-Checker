import { emptyCalculatorForm, validateCalculatorStep } from './calculatorForm'
import type { CalculatorFormValues } from './calculatorForm'

const storageKey = 'solar-checker:calculator:v1'

export interface CalculatorSession {
  values: CalculatorFormValues
  step: number
  submitted: boolean
}

export function createCalculatorSession(): CalculatorSession {
  return { values: { ...emptyCalculatorForm }, step: 1, submitted: false }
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
    const values = { ...emptyCalculatorForm }
    for (const key of Object.keys(values) as (keyof CalculatorFormValues)[]) {
      const value = stored.values[key]
      if (typeof value !== 'string') return initial
      if (key === 'daytimeUsage') {
        if (!['', 'low', 'medium', 'high'].includes(value)) return initial
        values.daytimeUsage = value as CalculatorFormValues['daytimeUsage']
      } else {
        values[key] = value
      }
    }
    const firstInvalid = [1, 2, 3].find(step => Object.keys(validateCalculatorStep(step, values)).length > 0)
    const step = Number.isInteger(stored.step) ? Math.max(1, Math.min(stored.step, firstInvalid ?? 4)) : 1
    return { values, step, submitted: stored.submitted === true && firstInvalid === undefined }
  } catch {
    return initial
  }
}

export function saveCalculatorSession(session: CalculatorSession) {
  try {
    window.sessionStorage.setItem(storageKey, JSON.stringify(session))
  } catch {
    // The form still works in memory when browser storage is unavailable.
  }
}
