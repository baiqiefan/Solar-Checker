import type { CalculatorFormValues } from './calculatorForm'
import type { AnalysisProvider, SolarAnalysis } from './solarAnalysis'

import { AnalysisFailure, type AnalysisOptions, type AnalysisStage, type FailureCode } from './analysisStatus'

export type AnalysisState =
  | { status: 'loading'; stage?: AnalysisStage }
  | { status: 'unavailable' | 'error'; code?: FailureCode }
  | { status: 'ready'; analysis: SolarAnalysis }

export async function requestAnalysis(provider: AnalysisProvider, values: CalculatorFormValues, options: AnalysisOptions = {}): Promise<AnalysisState> {
  try {
    const analysis = await provider(values, options)
    return analysis ? { status: 'ready', analysis } : { status: 'unavailable' }
  } catch (error) {
    if (error instanceof AnalysisFailure) return { code: error.code,
      status: error.code === 'invalid-result' || error.code === 'calculation-failed' ? 'error' : 'unavailable' }
    return { status: 'error' }
  }
}
