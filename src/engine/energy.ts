/** Hour-by-hour match of household use and solar output (no battery). */
import { HOURS_PER_YEAR, monthlyTotals } from './calendar.js'

export interface EnergyMonth {
  /** 1..12 */
  month: number
  loadKwh: number
  generationKwh: number
  selfConsumedKwh: number
  exportedKwh: number
  importedKwh: number
}

export function matchHourly(load: readonly number[], perKwp: readonly number[], kwp: number): EnergyMonth[] {
  if (load.length !== HOURS_PER_YEAR || perKwp.length !== HOURS_PER_YEAR) {
    throw new Error(`load and solar must both have ${HOURS_PER_YEAR} hourly values`)
  }
  if (![load, perKwp].every((xs) => xs.every((v) => Number.isFinite(v) && v >= 0))) {
    throw new Error('hourly values must be numbers >= 0')
  }
  if (!Number.isFinite(kwp) || kwp < 0) throw new Error('kwp must be a number >= 0')
  const gen = perKwp.map((v) => v * kwp)
  const self = monthlyTotals(load.map((l, i) => Math.min(l, gen[i])))
  const exported = monthlyTotals(load.map((l, i) => Math.max(0, gen[i] - l)))
  const imported = monthlyTotals(load.map((l, i) => Math.max(0, l - gen[i])))
  const loads = monthlyTotals(load)
  const gens = monthlyTotals(gen)
  return loads.map((loadKwh, i) => ({
    month: i + 1,
    loadKwh,
    generationKwh: gens[i],
    selfConsumedKwh: self[i],
    exportedKwh: exported[i],
    importedKwh: imported[i],
  }))
}

/** Share of generation used on site, 0..1 (0 when there is no generation). */
export function selfConsumptionRatio(months: readonly EnergyMonth[]): number {
  const gen = months.reduce((a, m) => a + m.generationKwh, 0)
  return gen > 0 ? months.reduce((a, m) => a + m.selfConsumedKwh, 0) / gen : 0
}
