import { useEffect, useState } from 'react'
import type { CalculatorFormValues } from '../lib/calculatorForm'
import { requestAnalysis, type AnalysisState } from '../lib/analysisRequest'
import { loadAnalysis } from '../lib/mockSolarAdapter'

// Keep one input-bound result for the dashboard and quotation report in this tab.
// The form replaces its values object on edit. A result for earlier values cannot match.
export function useCalculatorAnalysis(values: CalculatorFormValues | null) {
  const [attempt, setAttempt] = useState(0)
  const [cached, setCached] = useState<{ input: CalculatorFormValues; attempt: number; state: AnalysisState } | null>(null)
  const hit = cached?.input === values && cached.attempt === attempt

  useEffect(() => {
    if (!values || hit) return
    let active = true
    void requestAnalysis(loadAnalysis, values).then(state => {
      if (active) setCached({ input: values, attempt, state })
    })
    return () => { active = false }
  }, [values, attempt, hit])

  const state: AnalysisState = hit && cached ? cached.state : { status: 'loading' }
  return { state, retry: () => setAttempt(current => current + 1) }
}
