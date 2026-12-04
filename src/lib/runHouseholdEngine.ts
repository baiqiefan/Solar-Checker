import { AnalysisFailure } from './analysisStatus'
import { adaptSimResult, type AnalysisSupplement } from './solarAnalysis'
import type { SolarSeries } from './solarResource'
import type { ScenarioResult, SimInput, SimResult } from './types'

/** This product branch can be built before Dev A's engine files reach it. */
export interface EngineModule {
  runEngine(input: SimInput, solar: SolarSeries): { result: SimResult; supplement: AnalysisSupplement }
}
const engineModules = import.meta.glob<EngineModule>('../engine/run.ts')
export const loadEngine = engineModules['../engine/run.ts']

const invalid = () => new AnalysisFailure('invalid-result', 'The calculation returned inconsistent results. Please review the inputs and retry.')
const finiteOrNull = (n: number | null) => n === null || Number.isFinite(n)

function checkScenario(scenario: ScenarioResult, input: SimInput) {
  let savings: number | null = 0
  if (scenario.months.length !== 12 || ![scenario.simplePaybackYears, scenario.discountedPaybackYears,
    scenario.irrPct, scenario.npvRm, scenario.year1SavingsRm].every(finiteOrNull)) throw invalid()
  for (const [i, row] of scenario.months.entries()) {
    const energy = [row.loadKwh, row.generationKwh, row.selfConsumedKwh, row.exportedKwh, row.importedKwh]
    if (row.month !== i + 1 || energy.some(n => !Number.isFinite(n) || n < 0)
      || Math.abs(row.loadKwh - input.monthlyKwh[i]) > 0.01
      || Math.abs(row.generationKwh - row.selfConsumedKwh - row.exportedKwh) > 0.01
      || Math.abs(row.loadKwh - row.selfConsumedKwh - row.importedKwh) > 0.01
      || ![row.billBeforeRm, row.billAfterRm, row.savingsRm].every(finiteOrNull)) throw invalid()
    if (row.billBeforeRm === null || row.billAfterRm === null) {
      if (row.savingsRm !== null) throw invalid()
    } else if (row.savingsRm === null || Math.abs(row.billBeforeRm - row.billAfterRm - row.savingsRm) > 0.005) throw invalid()
    savings = savings === null || row.savingsRm === null ? null : savings + row.savingsRm
  }
  if (savings === null || scenario.year1SavingsRm === null) {
    if (savings !== scenario.year1SavingsRm) throw invalid()
  } else if (Math.abs(savings - scenario.year1SavingsRm) > 0.005) throw invalid()
}

export function normalizeEngineOutput({ result, supplement }: ReturnType<EngineModule['runEngine']>, input: SimInput, solar: SolarSeries) {
  try {
    if (result.isMock !== false || result.headline !== 'mid' || result.solar.source !== solar.source
      || result.solar.weatherYear !== solar.weatherYear || result.solar.annualKwhPerKwp !== solar.annualKwhPerKwp) throw invalid()
    for (const name of ['low', 'mid', 'high'] as const) {
      if (result.scenarios[name].scenario !== name) throw invalid()
      checkScenario(result.scenarios[name], input)
    }
    const total = result.scenarios.mid.months.reduce((sum, row) => sum + row.generationKwh, 0)
    if (!Number.isFinite(result.solar.annualGenerationKwh) || Math.abs(total - result.solar.annualGenerationKwh) > 0.01) throw invalid()

    const { projection, modeledYears, initialCostRm } = supplement
    if (!projection || !modeledYears || !Number.isInteger(modeledYears) || projection.length !== modeledYears + 1
      || initialCostRm == null || !Number.isFinite(initialCostRm) || initialCostRm < 0
      || projection[0].netCashFlowRm !== -initialCostRm || projection[0].grossSavingsRm !== 0
      || !projection.every((p, i) => p.year === i && finiteOrNull(p.netCashFlowRm) && finiteOrNull(p.grossSavingsRm))) throw invalid()
    const analysis = adaptSimResult(result, supplement)
    analysis.assumptions.push({
      label: 'PVGIS weather grid and panel orientation',
      value: solar.lat + '° N, ' + solar.lon + '° E; tilt ' + solar.tiltDeg + '°, bearing ' + solar.azimuthDeg + '°; ' + solar.mounting + ' mounting',
    })
    return analysis
  } catch {
    throw invalid()
  }
}
