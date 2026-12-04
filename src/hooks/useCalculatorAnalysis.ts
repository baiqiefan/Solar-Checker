import { useEffect, useRef, useState } from 'react'
import type { CalculatorFormValues } from '../lib/calculatorForm'
import { requestAnalysis, type AnalysisState } from '../lib/analysisRequest'
import { loadAnalysis } from '../lib/realSolarAdapter'

interface RequestEntry { input: CalculatorFormValues; attempt: number; state: AnalysisState }

export function useCalculatorAnalysis(values: CalculatorFormValues | null) {
  const [attempt, setAttempt] = useState(0)
  const [entry, setEntry] = useState<RequestEntry | null>(null)
  const settled = useRef<RequestEntry | null>(null)
  useEffect(() => {
    if (!values || (settled.current?.input === values && settled.current.attempt === attempt)) return
    const controller = new AbortController()
    const update = (state: AnalysisState) => {
      if (!controller.signal.aborted) setEntry({ input: values, attempt, state })
    }
    // Skip a mount that React discarded before the request started.
    void Promise.resolve().then(async () => {
      if (controller.signal.aborted) return
      const state = await requestAnalysis(loadAnalysis, values, {
        signal: controller.signal, onStage: stage => update({ status: 'loading', stage }),
      })
      if (controller.signal.aborted) return
      settled.current = { input: values, attempt, state }
      update(state)
    })
    return () => controller.abort()
  }, [values, attempt])
  const state: AnalysisState = entry && entry.input === values && entry.attempt === attempt ? entry.state : { status: 'loading' }
  return { state, retry: () => setAttempt(current => current + 1) }
}
