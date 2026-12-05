import { validateCalculatorStep, type CalculatorFormValues } from './calculatorForm'
import { AnalysisFailure } from './analysisStatus'
import type { OccupancyPreset, SimInput } from './types'

const occupancy: Record<Exclude<CalculatorFormValues['daytimeUsage'], ''>, OccupancyPreset> = {
  low: 'out_weekdays', medium: 'work_from_home', high: 'home_all_day',
}

function amount(value: string): number {
  const text = value.trim()
  if (!text) throw new AnalysisFailure('missing-input', 'Complete the required household and quotation details.')
  const number = Number(text.replaceAll(',', ''))
  if (!Number.isFinite(number)) throw new AnalysisFailure('missing-input', 'Check the numbers in your calculator inputs.')
  return number
}

/** All form quantities are entered in engine units. The monthly bill is a reference, never inverted into kWh. */
export function mapCalculatorInput(values: CalculatorFormValues): SimInput {
  for (const step of [1, 2, 3]) {
    const errors = validateCalculatorStep(step, values)
    const first = Object.values(errors)[0]
    if (first) throw new AnalysisFailure('missing-input', first)
  }
  if ((values.phase !== 'single' && values.phase !== 'three') || !values.daytimeUsage || !values.includeRebate || values.monthlyKwh.length !== 12) {
    throw new AnalysisFailure('missing-input', 'Enter the electrical phase, usage pattern, rebate choice, and all twelve monthly readings.')
  }
  const claims: NonNullable<SimInput['quoteClaims']> = {}
  if (values.claimedMonthlySavingsMyr.trim()) claims.monthlySavingsRm = amount(values.claimedMonthlySavingsMyr)
  if (values.claimedPaybackYears.trim()) claims.paybackYears = amount(values.claimedPaybackYears)
  return {
    lat: amount(values.latitude), lon: amount(values.longitude),
    tiltDeg: amount(values.tiltDeg), azimuthDeg: amount(values.azimuthDeg),
    monthlyKwh: values.monthlyKwh.map(amount), occupancy: occupancy[values.daytimeUsage],
    phase: values.phase, airconNightHours: amount(values.airconNightHours),
    systemKwp: amount(values.quotedSystemSizeKwp), systemPriceRm: amount(values.quotedPriceMyr),
    includeRebate: values.includeRebate === 'yes',
    ...(values.inverterKwac.trim() ? { inverterKwac: amount(values.inverterKwac) } : {}),
    ...(Object.keys(claims).length ? { quoteClaims: claims } : {}),
  }
}
