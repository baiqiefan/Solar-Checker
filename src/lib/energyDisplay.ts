import type { SolarAnalysis } from './solarAnalysis'

/**
 * Whole percentages for the displayed year-one solar split, using the engine's kWh totals.
 * Independently summed hourly floats can differ in their last digits. Grid imports supply
 * home demand and are outside this share of solar generation.
 */
export function solarShares(energy: SolarAnalysis['energy']) {
  const { generationKwh, selfConsumedKwh, exportedKwh } = energy
  if (generationKwh === null || selfConsumedKwh === null || exportedKwh === null ||
    ![generationKwh, selfConsumedKwh, exportedKwh].every(value => Number.isFinite(value) && value >= 0)) return null

  const total = selfConsumedKwh + exportedKwh
  if (!Number.isFinite(total) || Math.abs(generationKwh - total) > 1e-9 * Math.max(total, generationKwh)) return 'unbalanced'
  if (total === 0) return null
  const homePct = Math.round(100 * (selfConsumedKwh / total))
  return { homePct, exportPct: 100 - homePct }
}
