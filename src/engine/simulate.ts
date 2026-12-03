/**
 * One year of a house with solar: hourly match -> monthly bills with and without solar.
 * Finance (payback, NPV, size sweep) builds on this.
 */
import type { Assumption, MonthRow, Scenario, SimInput } from '../lib/types'
import { calculateAtapBill } from './atap/bill.js'
import { atap } from './atap/constants.js'
import { DAYS_IN_MONTH } from './calendar.js'
import { req } from './constant.js'
import { matchHourly, selfConsumptionRatio } from './energy.js'
import { buildHourlyLoad } from './load/profile.js'
import type { SolarSeries } from './solar/pvgis.js'
import { calculateBill } from './tariff/bill.js'

/** The last full year with an announced AFA rate for every month. Not a leap year. */
export const BILL_YEAR = 2026

export type YearInput = Pick<
  SimInput,
  'lon' | 'systemKwp' | 'inverterKwac' | 'phase' | 'monthlyKwh' | 'occupancy' | 'airconNightHours'
>

export interface YearResult {
  scenario: Scenario
  selfConsumptionRatio: number
  months: MonthRow[]
  /** null if any month's solar bill cannot be worked out yet. */
  year1SavingsRm: number | null
}

/** Peninsular Malaysia ends near 104.3 E; Sabah, Sarawak and Labuan start near 109.5 E. */
const PENINSULAR_MAX_LON = 106

const phaseLimitKwac = (phase: SimInput['phase']) =>
  phase === 'single'
    ? req(atap.maxCapacitySinglePhase, 'atap.maxCapacitySinglePhase')
    : req(atap.maxCapacityThreePhase, 'atap.maxCapacityThreePhase')

/** Inverter size: the quoted one, or the panel size up to the phase limit. */
export function inverterKwac(input: Pick<SimInput, 'systemKwp' | 'inverterKwac' | 'phase'>): number {
  return input.inverterKwac ?? Math.min(input.systemKwp, phaseLimitKwac(input.phase))
}

/** Whole-kWh meter readings: round the running total so no energy is lost over the year. */
function meterKwh(monthly: readonly number[]): number[] {
  let total = 0
  let read = 0
  return monthly.map((kwh) => {
    total += kwh
    const now = Math.round(total)
    const used = now - read
    read = now
    return used
  })
}

/** Add money in whole sen. */
const addRm = (xs: readonly number[]) => Math.round(xs.reduce((a, x) => a + x * 100, 0)) / 100

export function simulateYear(
  input: YearInput,
  solar: Pick<SolarSeries, 'weatherYear' | 'hourlyKwhPerKwp'>,
  scenario: Scenario,
): YearResult {
  const { systemKwp, monthlyKwh, occupancy, airconNightHours } = input
  if (!Number.isFinite(input.lon)) throw new Error('lon must be a number')
  if (input.lon > PENINSULAR_MAX_LON) {
    throw new Error('TNB rates and Solar ATAP cover Peninsular Malaysia only, not Sabah, Sarawak or Labuan')
  }
  if (!Number.isFinite(systemKwp) || systemKwp < 0) throw new Error('systemKwp must be a number >= 0')
  const kwac = inverterKwac(input)
  if (!Number.isFinite(kwac) || kwac < 0) throw new Error('inverterKwac must be a number >= 0')

  // The inverter cannot deliver more than its rating in any hour.
  const perKwp =
    systemKwp > 0 ? solar.hourlyKwhPerKwp.map((v) => Math.min(v, kwac / systemKwp)) : solar.hourlyKwhPerKwp
  const load = buildHourlyLoad({ monthlyKwh, occupancy, airconNightHours, year: solar.weatherYear, scenario })
  const energy = matchHourly(load, perKwp, systemKwp)

  const loadRead = meterKwh(energy.map((e) => e.loadKwh))
  const importRead = meterKwh(energy.map((e) => e.importedKwh))
  const exportRead = meterKwh(energy.map((e) => e.exportedKwh))

  const months = energy.map((e, i): MonthRow => {
    const mm = String(e.month).padStart(2, '0')
    const period = { from: `${BILL_YEAR}-${mm}-01`, to: `${BILL_YEAR}-${mm}-${DAYS_IN_MONTH[e.month - 1]}` }
    // The 800 kWh limit ends in 2026, so use the normal one.
    const before = calculateBill({ kwh: loadRead[i], ...period, temporaryRules: false }).totalRm
    const after = calculateAtapBill({
      importKwh: importRead[i],
      exportKwh: exportRead[i],
      inverterKwac: kwac,
      ...period,
    }).totalRm
    return { ...e, billBeforeRm: before, billAfterRm: after, savingsRm: after === null ? null : addRm([before, -after]) }
  })
  const savings = months.map((m) => m.savingsRm)
  return {
    scenario,
    selfConsumptionRatio: selfConsumptionRatio(energy),
    months,
    year1SavingsRm: savings.every((s) => s !== null) ? addRm(savings) : null,
  }
}

/** What the UI must disclose about the bills. */
export function billAssumptions(input: YearInput): Assumption[] {
  const out: Assumption[] = [
    {
      id: 'bill.year',
      label: 'Monthly fuel charge (AFA) used for every bill',
      value: `Announced rates, Jan-Dec ${BILL_YEAR}`,
      unit: '',
      source: 'TNB: https://www.mytnb.com.my/tariff/index.html',
    },
    {
      id: 'bill.temporaryThreshold',
      label: 'The temporary 800 kWh limit (Sep-Dec 2026) is left out because it ends',
      value: true,
      unit: '',
      source: 'TNB: https://www.mytnb.com.my/tariff/index.html',
    },
  ]
  if (input.inverterKwac === undefined) {
    out.push({
      id: 'bill.inverterKwac',
      label: 'Inverter size, not stated in the quote',
      value: inverterKwac(input),
      unit: 'kWac',
      source: 'Modelling assumption: same as the panels, up to the phase limit',
    })
  }
  if (inverterKwac(input) > phaseLimitKwac(input.phase)) {
    out.push({
      id: 'bill.aboveLimit',
      label: 'Export credit counts only if the connection check (CCC) is approved: inverter is above the limit',
      value: phaseLimitKwac(input.phase),
      unit: 'kWac',
      source: atap.capacityLimitRule.source,
    })
  }
  return out
}
