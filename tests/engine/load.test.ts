import { describe, expect, it } from 'vitest'
import { hourCalendar, monthlyTotals } from '../../src/engine/calendar'
import { matchHourly, selfConsumptionRatio } from '../../src/engine/energy'
import {
  airconHoursByClock,
  buildHourlyLoad,
  dayShape,
  loadAssumptions,
  type LoadInput,
} from '../../src/engine/load/profile'
import solar from '../fixtures/solar-kl.json'

const PRESETS = ['out_weekdays', 'work_from_home', 'home_all_day'] as const
const SCENARIOS = ['low', 'mid', 'high'] as const
const monthlyKwh = [520, 500, 580, 610, 640, 600, 590, 600, 580, 570, 540, 530]
const base: LoadInput = { monthlyKwh, occupancy: 'out_weekdays', airconNightHours: 6, year: 2021, scenario: 'mid' }
const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0)
const dayShare = (input: LoadInput) => {
  const cal = hourCalendar(input.year)
  const load = buildHourlyLoad(input)
  return sum(load.filter((_, i) => cal[i].hour >= 6 && cal[i].hour < 18)) / sum(load)
}

describe('buildHourlyLoad', () => {
  for (const occupancy of PRESETS) {
    for (const scenario of SCENARIOS) {
      for (const airconNightHours of [0, 2.5, 6, 12]) {
        it(`matches every bill and is never negative: ${occupancy}/${scenario}/${airconNightHours}h`, () => {
          const load = buildHourlyLoad({ ...base, occupancy, scenario, airconNightHours })
          expect(load).toHaveLength(8760)
          expect(load.every((v) => Number.isFinite(v) && v >= 0)).toBe(true)
          monthlyTotals(load).forEach((t, i) => expect(t).toBeCloseTo(monthlyKwh[i], 8))
        })
      }
    }
  }

  it('reproduces the measured 39% daytime share for the measured mix of families', () => {
    const at = { ...base, airconNightHours: 5.5 }
    const mix =
      0.55 * dayShare({ ...at, occupancy: 'out_weekdays' }) + 0.45 * dayShare({ ...at, occupancy: 'home_all_day' })
    expect(mix).toBeCloseTo(5.4 / 13.8, 2)
  })

  it('orders presets by how much they are home, and scenarios low < mid < high', () => {
    const wfh = dayShare({ ...base, occupancy: 'work_from_home' })
    expect(dayShare(base)).toBeLessThan(wfh)
    expect(wfh).toBeLessThan(dayShare({ ...base, occupancy: 'home_all_day' }))
    for (const occupancy of PRESETS) {
      const [low, mid, high] = SCENARIOS.map((scenario) => dayShare({ ...base, occupancy, scenario }))
      expect(low).toBeLessThan(mid)
      expect(mid).toBeLessThan(high)
      expect(mid - low).toBeGreaterThan(high - mid)
    }
  })

  it('more night air-con means a smaller daytime share', () => {
    const shares = [0, 3, 6, 10].map((airconNightHours) => dayShare({ ...base, airconNightHours }))
    for (let i = 1; i < shares.length; i++) expect(shares[i]).toBeLessThan(shares[i - 1])
  })

  // Worked out by hand from the rules by a second checker, not from the code.
  it.each([
    [6, [1.28671, 0.82037, 0.45576, 1.05954, 1.58102]],
    [12, [1.13342, 1.38984, 0.28621, 1.54004, 1.31825]],
  ])('matches hand-calculated hours with %i h air-con', (airconNightHours, expected) => {
    const load = buildHourlyLoad({ ...base, year: 2023, airconNightHours, monthlyKwh: new Array(12).fill(600) })
    const monday = load.slice(24, 48) // 2 Jan 2023
    ;[3, 6, 12, 20, 23].forEach((h, i) => expect(monday[h]).toBeCloseTo(expected[i], 4))
  })

  it('low also uses less at midday relative to early morning', () => {
    const mid = dayShape('out_weekdays', false, 6, 'mid')
    const low = dayShape('out_weekdays', false, 6, 'low')
    expect(low[12] / low[7]).toBeCloseTo((0.7 * mid[12]) / mid[7], 10)
  })

  it('uses real weekdays of the weather year', () => {
    const load = buildHourlyLoad({ ...base, year: 2023 }) // 1 Jan 2023 = Sunday, 2 Jan = Monday
    expect(load[12]).toBeGreaterThan(load[24 + 12])
  })

  it('gives an all-zero month for zero kWh', () => {
    const load = buildHourlyLoad({ ...base, monthlyKwh: [0, ...monthlyKwh.slice(1)] })
    expect(load.slice(0, 31 * 24).every((v) => v === 0)).toBe(true)
  })

  it.each([
    [{ monthlyKwh: [1, 2, 3] }],
    [{ monthlyKwh: [-1, ...monthlyKwh.slice(1)] }],
    [{ monthlyKwh: [NaN, ...monthlyKwh.slice(1)] }],
    [{ airconNightHours: -1 }],
    [{ airconNightHours: 12.5 }],
    [{ airconNightHours: NaN }],
  ])('rejects bad input %j', (bad) => {
    expect(() => buildHourlyLoad({ ...base, ...bad })).toThrow()
  })
})

describe('shape helpers', () => {
  it('places air-con 23:00-05:00 for 6 h, with part hours and a 12 h limit', () => {
    const on = (h: number) => airconHoursByClock(h).flatMap((v, i) => (v > 0 ? [i] : []))
    expect(on(6)).toEqual([0, 1, 2, 3, 4, 23])
    expect(airconHoursByClock(6.5)[22]).toBeCloseTo(0.5)
    expect(on(12)).toEqual([0, 1, 2, 3, 4, 5, 6, 19, 20, 21, 22, 23])
    expect(on(0)).toEqual([])
    for (const h of [0.25, 1, 6.5, 10, 11, 12]) expect(sum(airconHoursByClock(h))).toBeCloseTo(h)
  })

  it('every day shape adds up to 1', () => {
    for (const p of PRESETS) {
      for (const s of SCENARIOS) {
        for (const weekend of [true, false]) expect(sum(dayShape(p, weekend, 7, s))).toBeCloseTo(1, 12)
      }
    }
  })

  it('discloses its assumptions with a source', () => {
    for (const a of loadAssumptions(base)) expect(a.source).toBeTruthy()
  })
})

describe('matchHourly against a real KL solar year', () => {
  const run = (over: Partial<LoadInput>, kwp: number) =>
    matchHourly(buildHourlyLoad({ ...base, year: solar.weatherYear, ...over }), solar.hourlyKwhPerKwp, kwp)

  it('balances energy every month', () => {
    for (const m of run({}, 8)) {
      expect(m.selfConsumedKwh + m.exportedKwh).toBeCloseTo(m.generationKwh, 8)
      expect(m.selfConsumedKwh + m.importedKwh).toBeCloseTo(m.loadKwh, 8)
    }
  })

  it('self-consumption rises low < mid < high and falls as the system grows', () => {
    for (const occupancy of PRESETS) {
      const r = SCENARIOS.map((scenario) => selfConsumptionRatio(run({ occupancy, scenario }, 5)))
      expect(r[0]).toBeLessThan(r[1])
      expect(r[1]).toBeLessThan(r[2])
    }
    expect(selfConsumptionRatio(run({}, 8))).toBeLessThan(selfConsumptionRatio(run({}, 3)))
  })

  it('never nets load and solar from different hours', () => {
    const at = (hour: number) => Array.from({ length: 8760 }, (_, i) => (i === hour ? 2 : 0))
    const [jan] = matchHourly(at(3), at(12), 1)
    expect(jan).toMatchObject({ selfConsumedKwh: 0, importedKwh: 2, exportedKwh: 2 })
  })

  it('rejects negative or missing hourly values', () => {
    const ok = new Array<number>(8760).fill(1)
    for (const bad of [-1, NaN, Infinity]) {
      expect(() => matchHourly(ok, [bad, ...ok.slice(1)], 1)).toThrow(/hourly/)
      expect(() => matchHourly([bad, ...ok.slice(1)], ok, 1)).toThrow(/hourly/)
    }
  })

  it('handles no solar and rejects bad arrays', () => {
    expect(selfConsumptionRatio(run({}, 0))).toBe(0)
    expect(() => matchHourly([1], [1], 1)).toThrow()
  })
})
