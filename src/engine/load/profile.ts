/**
 * Household usage: 12 monthly kWh -> 8760 hourly kWh in Malaysia time.
 *
 * Every month adds up exactly to the bill. Only the SHAPE within a day is modelled.
 * Each day is split in two:
 *   1. night air-conditioning: a share of the day's kWh that grows with the hours it runs
 *   2. everything else: a fraction falls in 06:00-18:00, the rest in 18:00-06:00
 *
 * What is measured and what is assumed (figures read from abstracts/excerpts, not full papers):
 * - MEASURED, 20 homes in KL/Selangor (doi 10.11591/eei.v10i1.2299): 5.4 kWh used in 06-18 and
 *   8.4 kWh in 18-06, of which night air-conditioning 3.43 kWh, for 5-6 h/day of use.
 *   Caveat: 19 of the 20 are low-cost apartments; our users live in landed houses.
 * - MEASURED timing: peaks 18:30-23:00 and 06:00-07:00, flat in between
 *   (doi 10.11591/eei.v8i3.1601, one terrace house).
 * - SURVEYED air-con timing: rises from 19:00, most on by 23:00, over half on until 05:00
 *   (doi 10.15027/32444).
 * - ASSUMED: the split between occupancy presets, the size of each hour's peak, the low/high
 *   spread, and that weekdays and weekends use the same kWh per day.
 *   The presets are set so that the mix of families in the measured homes (55% dual income ->
 *   out_weekdays, 45% single income or seniors -> home_all_day) gives the measured average.
 *
 * Hourly averages are smoother than real use, which overstates self-consumption. So the 'low'
 * scenario moves further from 'mid' than 'high' does, and also moves daytime use away from the
 * middle of the day. The range is illustrative: it is NOT a worst case, and it has not been
 * checked against hourly data from landed homes. Income type is only a proxy for who is home,
 * and the air-con share per hour divides NIGHT kWh by DAILY hours of use, so it is an estimate.
 */
import type { Assumption, OccupancyPreset, Scenario } from '../../lib/types'
import { DAYS_IN_MONTH, hourCalendar } from '../calendar.js'

export interface LoadInput {
  /** Jan..Dec, kWh per month (length 12). */
  monthlyKwh: readonly number[]
  occupancy: OccupancyPreset
  /** 0..12; may be fractional. */
  airconNightHours: number
  /** Must be the solar series' weatherYear so weekdays line up with the solar hours. */
  year: number
  scenario: Scenario
}

const MEASURED = { dayKwh: 5.4, nightKwh: 8.4, nightAirconKwh: 3.43, airconHours: 5.5 }

/** Estimated share of a day's kWh taken by each hour of night air-conditioning (about 4.5%). */
export const AIRCON_SHARE_PER_HOUR =
  MEASURED.nightAirconKwh / (MEASURED.dayKwh + MEASURED.nightKwh) / MEASURED.airconHours

/** Fraction of the non-night-aircon kWh that falls in 06:00-18:00 ('mid' scenario). */
export const DAY_FRACTION: Record<OccupancyPreset, { weekday: number; weekend: number }> = {
  out_weekdays: { weekday: 0.42, weekend: 0.52 },
  work_from_home: { weekday: 0.56, weekend: 0.52 },
  home_all_day: { weekday: 0.6, weekend: 0.6 },
}

export const SCENARIO_SHIFT: Record<Scenario, number> = { low: -0.12, mid: 0, high: 0.08 }

/** Relative use per clock hour inside each half of the day (normalised below). */
const HOUR_WEIGHT = [
  0.7, 0.7, 0.7, 0.7, 0.7, 0.7, // 00-06 asleep
  1.8, 1.2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, // 06-18 morning peak, then flat
  1.3, 1.8, 1.8, 1.8, 1.8, 1.2, // 18-24 evening peak
]
const isDay = (h: number) => h >= 6 && h < 18

/** ASSUMED: in 'low', use in 08-17 is 30% lighter relative to the morning and 17:00-18:00. */
const LOW_MIDDAY_FACTOR = 0.7

function hourWeights(scenario: Scenario): number[] {
  return HOUR_WEIGHT.map((w, h) => (scenario === 'low' && h >= 8 && h < 17 ? w * LOW_MIDDAY_FACTOR : w))
}

/**
 * Hours of air-con running in each clock hour. Ends at 05:00; beyond 10 h it starts at 19:00
 * and runs later into the morning.
 */
export function airconHoursByClock(hours: number): number[] {
  const out = new Array<number>(24).fill(0)
  const start = Math.max(19, 29 - hours)
  const end = start + hours
  for (let h = 19; h < 31; h++) out[h % 24] += Math.max(0, Math.min(h + 1, end) - Math.max(h, start))
  return out
}

/** One day's use as 24 fractions that add up to 1. */
export function dayShape(
  occupancy: OccupancyPreset,
  weekend: boolean,
  airconNightHours: number,
  scenario: Scenario,
): number[] {
  const airconShare = AIRCON_SHARE_PER_HOUR * airconNightHours
  const aircon = airconHoursByClock(airconNightHours)
  const day = DAY_FRACTION[occupancy][weekend ? 'weekend' : 'weekday'] + SCENARIO_SHIFT[scenario]
  const weights = hourWeights(scenario)
  const total = (inDay: boolean) => weights.reduce((a, w, h) => a + (isDay(h) === inDay ? w : 0), 0)
  const dayTotal = total(true)
  const nightTotal = total(false)
  return weights.map((w, h) => {
    const rest = isDay(h) ? (day * w) / dayTotal : ((1 - day) * w) / nightTotal
    return (1 - airconShare) * rest + AIRCON_SHARE_PER_HOUR * aircon[h]
  })
}

export function buildHourlyLoad(input: LoadInput): number[] {
  const { monthlyKwh, occupancy, airconNightHours, year, scenario } = input
  if (monthlyKwh.length !== 12) throw new Error(`monthlyKwh needs 12 values, got ${monthlyKwh.length}`)
  if (monthlyKwh.some((k) => !Number.isFinite(k) || k < 0)) throw new Error('monthlyKwh must be numbers >= 0')
  if (!Number.isFinite(airconNightHours) || airconNightHours < 0 || airconNightHours > 12) {
    throw new Error('airconNightHours must be between 0 and 12')
  }
  const weekday = dayShape(occupancy, false, airconNightHours, scenario)
  const weekend = dayShape(occupancy, true, airconNightHours, scenario)
  return hourCalendar(year).map((c) => {
    const shape = c.weekday === 0 || c.weekday === 6 ? weekend : weekday
    return (monthlyKwh[c.month - 1] / DAYS_IN_MONTH[c.month - 1]) * shape[c.hour]
  })
}

/** What the UI must disclose about the usage model. */
export function loadAssumptions(input: Pick<LoadInput, 'occupancy' | 'airconNightHours'>): Assumption[] {
  const d = DAY_FRACTION[input.occupancy]
  const weekly = (5 * d.weekday + 2 * d.weekend) / 7
  const restShare = 1 - AIRCON_SHARE_PER_HOUR * input.airconNightHours
  return [
    {
      id: 'load.shape',
      label: 'Hourly usage is estimated from monthly kWh, not measured in this home',
      value: true,
      unit: '',
      source: 'Fitted to 20 measured KL/Selangor homes, mostly apartments (doi 10.11591/eei.v10i1.2299)',
    },
    {
      id: 'load.dayFraction',
      label: 'Use between 06:00 and 18:00, excluding night air-conditioning (mid scenario)',
      value: Math.round(weekly * 100),
      unit: '%',
      source: 'Modelling assumption for this occupancy choice, fitted to doi 10.11591/eei.v10i1.2299',
    },
    {
      id: 'load.airconShare',
      label: 'Share of daily use taken by night air-conditioning',
      value: Math.round(AIRCON_SHARE_PER_HOUR * input.airconNightHours * 100),
      unit: '%',
      source: 'Estimate from doi 10.11591/eei.v10i1.2299; timing from survey doi 10.15027/32444',
    },
    {
      id: 'load.range',
      label: 'Illustrative low / high range: change in the share of ALL use between 06:00 and 18:00',
      value: `${(SCENARIO_SHIFT.low * restShare * 100).toFixed(1)} / +${(SCENARIO_SHIFT.high * restShare * 100).toFixed(1)}`,
      unit: 'percentage points',
      source: 'Modelling assumption, not checked against landed homes; low also has lighter midday use',
    },
  ]
}
