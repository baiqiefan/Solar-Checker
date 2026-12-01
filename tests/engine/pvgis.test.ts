import { describe, expect, it } from 'vitest'
import { HOURS_PER_YEAR, hourCalendar } from '../../src/engine/calendar'
import {
  buildPvgisUrl,
  compassToPvgisAspect,
  fetchPvgisSeries,
  parsePvgisTime,
  pickRepresentativeYear,
  seriesFromPvgisJson,
  toMytYears,
  type PvgisHourlyRecord,
} from '../../src/engine/solar/pvgis'

const HOUR = 3_600_000
const pad = (n: number, w = 2) => String(n).padStart(w, '0')

/** PVGIS-style "YYYYMMDD:HH30" label for a UTC hour start. */
function label(t: number): string {
  const d = new Date(t)
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}:${pad(d.getUTCHours())}30`
}

/**
 * Synthetic PVGIS series for whole UTC years. P encodes the UTC hour itself
 * (hours since 2000-01-01 UTC) so tests can see exactly which UTC hour landed where.
 */
function synth(fromYear: number, toYear: number, p?: (t: number) => number): PvgisHourlyRecord[] {
  const out: PvgisHourlyRecord[] = []
  const base = Date.UTC(2000, 0, 1)
  for (let t = Date.UTC(fromYear, 0, 1); t <= Date.UTC(toYear, 11, 31, 23); t += HOUR) {
    out.push({ time: label(t), P: p ? p(t) : (t - base) / HOUR })
  }
  return out
}
const utcId = (y: number, m: number, d: number, h: number) => (Date.UTC(y, m - 1, d, h) - Date.UTC(2000, 0, 1)) / HOUR
/** index in the 8760 array for MYT wall-clock (month 1-12, day, hour) */
const idx = (m: number, d: number, h: number) => {
  const days = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31].slice(0, m - 1).reduce((a, b) => a + b, 0)
  return (days + d - 1) * 24 + h
}

describe('compassToPvgisAspect', () => {
  it('maps compass bearings to PVGIS aspect (0 = S, 90 = W, −90 = E)', () => {
    expect(compassToPvgisAspect(180)).toBe(0)
    expect(compassToPvgisAspect(270)).toBe(90)
    expect(compassToPvgisAspect(90)).toBe(-90)
    expect(compassToPvgisAspect(0)).toBe(-180)
    expect(compassToPvgisAspect(360)).toBe(-180)
    expect(compassToPvgisAspect(225)).toBe(45) // south-west
    expect(compassToPvgisAspect(135)).toBe(-45) // south-east
  })
})

describe('parsePvgisTime', () => {
  it('reads the UTC hour start and ignores the :30 mid-hour label', () => {
    expect(parsePvgisTime('20230101:0030')).toBe(Date.UTC(2023, 0, 1, 0))
    expect(parsePvgisTime('20231231:2330')).toBe(Date.UTC(2023, 11, 31, 23))
  })
  it('rejects other formats', () => {
    expect(() => parsePvgisTime('2023-01-01T00:30')).toThrow()
  })
  it('rejects impossible dates and times instead of rolling them over', () => {
    expect(() => parsePvgisTime('20230229:0030')).toThrow(/invalid/) // 2023 is not a leap year
    expect(() => parsePvgisTime('20230101:2430')).toThrow(/invalid/)
    expect(() => parsePvgisTime('20230101:0099')).toThrow(/invalid/)
    expect(() => parsePvgisTime('20231301:0030')).toThrow(/invalid/)
    expect(parsePvgisTime('20200229:1230')).toBe(Date.UTC(2020, 1, 29, 12))
  })
})

describe('toMytYears', () => {
  it('shifts UTC to MYT (+8 h): MYT hour h reads UTC hour h − 8', () => {
    const y = toMytYears(synth(2023, 2023)).get(2023)!
    expect(y).toHaveLength(HOURS_PER_YEAR)
    // MYT 2 Jan 12:00 = UTC 2 Jan 04:00
    expect(y[idx(1, 2, 12)] * 1000).toBeCloseTo(utcId(2023, 1, 2, 4))
    // MYT 31 Dec 23:00 = UTC 31 Dec 15:00
    expect(y[idx(12, 31, 23)] * 1000).toBeCloseTo(utcId(2023, 12, 31, 15))
    // MYT 1 Jan 08:00 = UTC 1 Jan 00:00 (first fetched hour)
    expect(y[idx(1, 1, 8)] * 1000).toBeCloseTo(utcId(2023, 1, 1, 0))
  })

  it('wraps the first 8 MYT hours to 31 Dec of the same year when the previous year is absent', () => {
    const y = toMytYears(synth(2023, 2023)).get(2023)!
    // MYT 1 Jan 03:00 would be UTC 31 Dec 2022 19:00 → use UTC 31 Dec 2023 19:00 instead
    expect(y[idx(1, 1, 3)] * 1000).toBeCloseTo(utcId(2023, 12, 31, 19))
  })

  it('uses every UTC hour of a non-leap year exactly once (annual total preserved)', () => {
    const recs = synth(2023, 2023, (t) => (new Date(t).getUTCHours() + 1) * 10)
    const y = toMytYears(recs).get(2023)!
    const utcTotal = recs.reduce((a, r) => a + r.P / 1000, 0)
    expect(y.reduce((a, b) => a + b, 0)).toBeCloseTo(utcTotal, 6)
    const ids = toMytYears(synth(2023, 2023)).get(2023)!.map((v) => Math.round(v * 1000))
    expect(new Set(ids).size).toBe(HOURS_PER_YEAR)
  })

  it('uses the real previous-year hours when they were fetched', () => {
    const years = toMytYears(synth(2022, 2023))
    expect([...years.keys()]).toEqual([2022, 2023])
    expect(years.get(2023)![idx(1, 1, 3)] * 1000).toBeCloseTo(utcId(2022, 12, 31, 19))
  })

  it('drops 29 Feb from leap years and keeps 1 Mar aligned', () => {
    const y = toMytYears(synth(2020, 2020)).get(2020)!
    expect(y).toHaveLength(HOURS_PER_YEAR)
    // MYT 1 Mar 00:00 = UTC 29 Feb 16:00
    expect(y[idx(3, 1, 0)] * 1000).toBeCloseTo(utcId(2020, 2, 29, 16))
    // MYT 28 Feb 23:00 = UTC 28 Feb 15:00
    expect(y[idx(2, 28, 23)] * 1000).toBeCloseTo(utcId(2020, 2, 28, 15))
  })

  it('converts W per kWp to kWh per kWp and clamps tiny negatives to 0', () => {
    const y = toMytYears(synth(2023, 2023, (t) => (new Date(t).getUTCHours() === 4 ? 500 : -0.5))).get(2023)!
    expect(y[idx(6, 15, 12)]).toBe(0.5) // UTC 04:00 = MYT 12:00
    expect(y[idx(6, 15, 3)]).toBe(0)
  })

  it('rejects gaps in the series', () => {
    const recs = synth(2023, 2023)
    recs.splice(100, 1)
    expect(() => toMytYears(recs)).toThrow(/contiguous/)
  })

  it('skips incomplete years', () => {
    const recs = synth(2023, 2023).slice(0, 5000)
    expect(toMytYears(recs).size).toBe(0)
  })
})

describe('pickRepresentativeYear', () => {
  it('picks the year closest to the median annual total', () => {
    const ys = [
      { year: 2019, annualKwhPerKwp: 1445 },
      { year: 2020, annualKwhPerKwp: 1332 },
      { year: 2021, annualKwhPerKwp: 1367 },
      { year: 2022, annualKwhPerKwp: 1339 },
      { year: 2023, annualKwhPerKwp: 1328 },
    ]
    expect(pickRepresentativeYear(ys).year).toBe(2022) // median 1339
  })

  it('handles an even number of years (median between two) deterministically', () => {
    // Real KL 2014–2023 totals: median = (1362 + 1367) / 2 = 1364.5, both 2.5 away.
    const kl = [1373, 1428, 1385, 1325, 1362, 1445, 1332, 1367, 1339, 1328].map((v, i) => ({
      year: 2014 + i,
      annualKwhPerKwp: v,
    }))
    const pick = pickRepresentativeYear(kl)
    expect([2018, 2021]).toContain(pick.year)
    expect(pickRepresentativeYear([...kl].reverse()).year).toBe(pick.year)
  })
})

describe('seriesFromPvgisJson / fetchPvgisSeries', () => {
  const req = { lat: 3.14, lon: 101.69, tiltDeg: 10, azimuthDeg: 180, startYear: 2022, endYear: 2023 }

  it('builds a SolarSeries with 8760 MYT hours and per-year totals', () => {
    const json = { outputs: { hourly: synth(2022, 2023, (t) => (new Date(t).getUTCFullYear() === 2022 ? 100 : 200)) } }
    const s = seriesFromPvgisJson(json, req)
    expect(s.hourlyKwhPerKwp).toHaveLength(HOURS_PER_YEAR)
    expect(s.years.map((y) => y.year)).toEqual([2022, 2023])
    expect(s.source).toBe('PVGIS-ERA5')
    expect(s.lossPct).toBe(14)
    expect(hourCalendar(s.weatherYear)).toHaveLength(HOURS_PER_YEAR)
  })

  it('puts the request parameters in the URL with the PVGIS aspect convention', () => {
    const url = new URL(buildPvgisUrl({ ...req, azimuthDeg: 90 }))
    expect(url.searchParams.get('aspect')).toBe('-90')
    expect(url.searchParams.get('raddatabase')).toBe('PVGIS-ERA5')
    expect(url.searchParams.get('peakpower')).toBe('1')
    expect(url.searchParams.get('pvcalculation')).toBe('1')
  })

  it("surfaces PVGIS's error message", async () => {
    const fake = async () => ({
      ok: false,
      status: 400,
      json: async () => ({ message: 'Location over the sea' }),
      text: async () => '',
    })
    await expect(fetchPvgisSeries(req, fake)).rejects.toThrow('PVGIS HTTP 400: Location over the sea')
  })
})
