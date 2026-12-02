import type { CalculatorFormValues } from './calculatorForm'
import type { AnalysisProvider, SolarAnalysis } from './solarAnalysis'

export type AnalysisState =
  | { status: 'loading' | 'unavailable' | 'error' }
  | { status: 'ready'; analysis: SolarAnalysis }

export async function requestAnalysis(provider: AnalysisProvider, values: CalculatorFormValues): Promise<AnalysisState> {
  try {
    const analysis = await provider(values)
    return analysis ? { status: 'ready', analysis } : { status: 'unavailable' }
  } catch {
    // Keep provider failures distinct from missing results and from an explicit demo.
    return { status: 'error' }
  }
}
