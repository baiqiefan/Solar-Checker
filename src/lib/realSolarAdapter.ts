/// <reference types="vite/client" />
import { AnalysisFailure } from './analysisStatus'
import { mapCalculatorInput } from './mapCalculatorInput'
import { loadEngine, normalizeEngineOutput, type EngineModule } from './runHouseholdEngine'
import { fetchSolarSeries, solarEndpoint } from './solarResource'
import type { AnalysisProvider } from './solarAnalysis'

export { mapCalculatorInput } from './mapCalculatorInput'

const publicSolarOrigin = 'https://solar-checker-five.vercel.app'

function defaultSolarOrigin() {
  if (import.meta.env.VITE_API_ORIGIN?.trim()) return import.meta.env.VITE_API_ORIGIN
  if (typeof window !== 'undefined' && (import.meta.env.DEV || ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname))) {
    return window.location.origin
  }
  return publicSolarOrigin
}

export function createRealAnalysisProvider({ origin = defaultSolarOrigin(), fetcher = fetch, engine = loadEngine }: {
  origin?: string
  fetcher?: typeof fetch
  engine?: (() => Promise<EngineModule>) | null
} = {}): AnalysisProvider {
  return async (values, options = {}) => {
    const input = mapCalculatorInput(values)
    options.signal?.throwIfAborted()
    if (!engine) throw new AnalysisFailure('engine-unavailable', 'The calculation engine is unavailable in this build.')
    const url = solarEndpoint(origin, input)
    options.onStage?.('loading-solar')
    const solar = await fetchSolarSeries(url, fetcher, options.signal)
    options.signal?.throwIfAborted()
    options.onStage?.('calculating')
    let module: EngineModule
    try { module = await engine() } catch { throw new AnalysisFailure('engine-unavailable', 'The calculation engine could not be loaded.') }
    // Yield once so the calculating state can paint before the synchronous size sweep.
    await new Promise<void>(resolve => setTimeout(resolve, 0))
    options.signal?.throwIfAborted()
    let output: ReturnType<EngineModule['runEngine']>
    try { output = module.runEngine(input, solar) } catch {
      throw new AnalysisFailure('calculation-failed', 'The household model could not complete this calculation.')
    }
    return normalizeEngineOutput(output, input, solar)
  }
}

export const loadAnalysis = createRealAnalysisProvider()
