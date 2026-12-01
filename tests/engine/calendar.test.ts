import { describe, expect, it } from 'vitest'
import { HOURS_PER_YEAR, hourCalendar, monthlyTotals } from '../../src/engine/calendar'

describe('hourCalendar', () => {
  it('has 8760 hours and real weekdays', () => {
    const cal = hourCalendar(2023)
    expect(cal).toHaveLength(HOURS_PER_YEAR)
    expect(cal[0]).toEqual({ month: 1, day: 1, hour: 0, weekday: 0 }) // 1 Jan 2023 was a Sunday
    expect(cal[HOURS_PER_YEAR - 1]).toEqual({ month: 12, day: 31, hour: 23, weekday: 0 })
  })

  it('skips 29 Feb in leap years but keeps real weekdays after it', () => {
    const cal = hourCalendar(2020)
    expect(cal).toHaveLength(HOURS_PER_YEAR)
    const mar1 = cal[(31 + 28) * 24]
    expect(mar1).toMatchObject({ month: 3, day: 1, hour: 0, weekday: 0 }) // 1 Mar 2020 was a Sunday
  })
})

describe('monthlyTotals', () => {
  it('sums hours into calendar months', () => {
    const t = monthlyTotals(new Array(HOURS_PER_YEAR).fill(1))
    expect(t).toEqual([31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31].map((d) => d * 24))
  })
  it('rejects arrays that are not 8760 long', () => {
    expect(() => monthlyTotals([1, 2, 3])).toThrow()
  })
})
