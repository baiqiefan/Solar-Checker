export type AnalysisStage = 'loading-solar' | 'calculating'

export interface AnalysisOptions {
  signal?: AbortSignal
  onStage?: (stage: AnalysisStage) => void
}

export type FailureCode = 'missing-input' | 'api-unavailable' | 'invalid-result' | 'calculation-failed' | 'engine-unavailable'

export class AnalysisFailure extends Error {
  constructor(readonly code: FailureCode, message: string) {
    super(message)
    this.name = 'AnalysisFailure'
  }
}
