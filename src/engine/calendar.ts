/**
 * One calendar for every hourly array in the engine (solar AND load), so they can't disagree.
 * A simulation year is always 8760 hours = 365 days in Malaysia time (MYT, UTC+8).
 * For a leap weather year, 29 Feb is dropped; weekdays still follow the real calendar.
 */

export const HOURS_PER_YEAR = 8760
export const MYT_OFFSET_HOURS = 8
export const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const

export interface HourInfo {
  /** 1..12 */
  month: number
  /** 1..31 */
  day: number
  /** 0..23, local clock hour in MYT (0 = 00:00–01:00) */
  hour: number
  /** 0 = Sunday … 6 = Saturday */
  weekday: number
}

const cache = new Map<number, HourInfo[]>()

/** Hour index (0..8759) → calendar info for the given year, in MYT. */
export function hourCalendar(year: number): HourInfo[] {
  const hit = cache.get(year)
  if (hit) return hit
  const out: HourInfo[] = []
  for (let m = 1; m <= 12; m++) {
    for (let d = 1; d <= DAYS_IN_MONTH[m - 1]; d++) {
      const weekday = new Date(Date.UTC(year, m - 1, d)).getUTCDay()
      for (let h = 0; h < 24; h++) out.push({ month: m, day: d, hour: h, weekday })
    }
  }
  cache.set(year, out)
  return out
}

/** Sum an 8760-hour array into 12 monthly totals (Jan..Dec). */
export function monthlyTotals(hourly: readonly number[]): number[] {
  if (hourly.length !== HOURS_PER_YEAR) {
    throw new Error(`expected ${HOURS_PER_YEAR} hourly values, got ${hourly.length}`)
  }
  const totals = new Array<number>(12).fill(0)
  let i = 0
  for (let m = 0; m < 12; m++) {
    const end = i + DAYS_IN_MONTH[m] * 24
    for (; i < end; i++) totals[m] += hourly[i]
  }
  return totals
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0
}
