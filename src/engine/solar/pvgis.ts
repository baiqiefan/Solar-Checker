/**
 * Hourly PV output per 1 kWp from PVGIS `seriescalc` (PVGIS-ERA5), converted to Malaysia time.
 *
 * Pure: no React, no globals — `fetch` is passed in so tests use fixtures, never the live API.
 *
 * PVGIS facts this relies on (checked against a live response on 2026-12-01):
 * - `outputs.hourly[].time` is "YYYYMMDD:HHMM" in UTC, the middle of the hour
 *   ("20230101:0030" = 00:00–01:00 UTC = 08:00–09:00 MYT).
 * - `P` is average PV power in W for `peakpower` kWp, so with peakpower=1, kWh = P / 1000.
 * - `aspect` convention: 0 = south, 90 = west, −90 = east (NOT a compass bearing).
 * - PVGIS-ERA5 covers 2005–2023 (startyear 2024 → HTTP 400).
 * - Responses have no CORS header → browsers must go through api/solar.ts.
 */
import { DAYS_IN_MONTH, HOURS_PER_YEAR, MYT_OFFSET_HOURS } from '../calendar.js'

export const PVGIS_BASE_URL = 'https://re.jrc.ec.europa.eu/api/v5_3/seriescalc'

/** Modelling assumptions for the PV calculation. Reported to the user as assumptions. */
export const PVGIS_DEFAULTS = {
  database: 'PVGIS-ERA5',
  /** PVGIS's own default system loss (cables, inverter, dirt, mismatch), %. */
  lossPct: 14,
  /**
   * 'free' = free-standing (well ventilated). 'building' = building-integrated (hotter → lower).
   * Typical Malaysian rooftop panels on rails sit in between; 'free' is the optimistic choice.
   */
  mounting: 'free' as PvgisMounting,
  firstYear: 2005,
  lastYear: 2023,
  /** Years used to pick a representative weather year. */
  representativeFrom: 2014,
  representativeTo: 2023,
} as const

export type PvgisMounting = 'free' | 'building'

export interface PvgisRequest {
  lat: number
  lon: number
  tiltDeg: number
  /** Compass bearing the panels face (0 = N, 90 = E, 180 = S, 270 = W). */
  azimuthDeg: number
  startYear: number
  endYear: number
  lossPct?: number
  mounting?: PvgisMounting
}

export interface PvgisHourlyRecord {
  time: string
  P: number
}

export interface YearYield {
  year: number
  annualKwhPerKwp: number
}

/** What the engine consumes: one representative weather year, hourly, per 1 kWp, in MYT. */
export interface SolarSeries {
  source: 'PVGIS-ERA5'
  lat: number
  lon: number
  tiltDeg: number
  azimuthDeg: number
  lossPct: number
  mounting: PvgisMounting
  /** The weather year whose annual total is closest to the median of the years fetched. */
  weatherYear: number
  annualKwhPerKwp: number
  /** 8760 values, kWh per kWp, index 0 = 1 Jan 00:00–01:00 MYT. */
  hourlyKwhPerKwp: number[]
  /** Annual yield of every complete year fetched, so the choice is visible. */
  years: YearYield[]
}

/** Compass bearing (0 = N, clockwise) → PVGIS aspect (0 = S, 90 = W, −90 = E), in [−180, 180). */
export function compassToPvgisAspect(azimuthDeg: number): number {
  const a = (((azimuthDeg - 180) % 360) + 540) % 360 - 180
  return Object.is(a, -0) ? 0 : a
}

export function buildPvgisUrl(req: PvgisRequest): string {
  const p = new URLSearchParams({
    lat: String(req.lat),
    lon: String(req.lon),
    peakpower: '1',
    loss: String(req.lossPct ?? PVGIS_DEFAULTS.lossPct),
    pvcalculation: '1',
    raddatabase: PVGIS_DEFAULTS.database,
    angle: String(req.tiltDeg),
    aspect: String(compassToPvgisAspect(req.azimuthDeg)),
    mountingplace: req.mounting ?? PVGIS_DEFAULTS.mounting,
    usehorizon: '1',
    startyear: String(req.startYear),
    endyear: String(req.endYear),
    outputformat: 'json',
  })
  return `${PVGIS_BASE_URL}?${p.toString()}`
}

/** "YYYYMMDD:HHMM" (UTC) → epoch ms of the START of that UTC hour. Rejects impossible dates. */
export function parsePvgisTime(time: string): number {
  const m = /^(\d{4})(\d{2})(\d{2}):(\d{2})(\d{2})$/.exec(time)
  if (!m) throw new Error(`unexpected PVGIS time format: ${time}`)
  const [y, mo, d, h, mi] = m.slice(1).map(Number)
  const t = Date.UTC(y, mo - 1, d, h)
  const back = new Date(t)
  if (
    h > 23 ||
    mi > 59 ||
    back.getUTCFullYear() !== y ||
    back.getUTCMonth() !== mo - 1 ||
    back.getUTCDate() !== d
  ) {
    throw new Error(`invalid PVGIS timestamp: ${time}`)
  }
  return t
}

const HOUR_MS = 3_600_000

/**
 * Turn PVGIS hourly records (UTC) into one 8760-hour MYT array per complete weather year.
 *
 * MYT hour t of year Y reads the UTC hour t − 8h. The first 8 MYT hours of 1 Jan come from
 * 31 Dec of the previous UTC year; if that wasn't fetched, we shift circularly and use the
 * last 8 UTC hours of year Y (31 Dec 16:00–23:00 UTC = night/sunrise in Malaysia), so every
 * UTC hour of the year is used exactly once and the annual total is unchanged.
 * 29 Feb is dropped from leap years.
 */
export function toMytYears(records: readonly PvgisHourlyRecord[]): Map<number, number[]> {
  const byUtcHour = new Map<number, number>()
  const utcYears = new Set<number>()
  let prev: number | null = null
  for (const r of records) {
    const t = parsePvgisTime(r.time)
    if (prev !== null && t - prev !== HOUR_MS) {
      throw new Error(`PVGIS series is not contiguous hourly at ${r.time}`)
    }
    prev = t
    if (!Number.isFinite(r.P)) throw new Error(`PVGIS P is not a number at ${r.time}`)
    byUtcHour.set(t, Math.max(0, r.P) / 1000) // W per kWp averaged over the hour → kWh per kWp
    utcYears.add(new Date(t).getUTCFullYear())
  }

  const out = new Map<number, number[]>()
  for (const year of [...utcYears].sort()) {
    // A UTC year is complete if it has its first and last hours.
    if (!byUtcHour.has(Date.UTC(year, 0, 1, 0)) || !byUtcHour.has(Date.UTC(year, 11, 31, 23))) continue
    const series: number[] = []
    for (let m = 0; m < 12; m++) {
      for (let d = 1; d <= DAYS_IN_MONTH[m]; d++) {
        for (let h = 0; h < 24; h++) {
          // MYT wall-clock (year, m, d, h) → UTC instant
          const utc = Date.UTC(year, m, d, h) - MYT_OFFSET_HOURS * HOUR_MS
          let v = byUtcHour.get(utc)
          if (v === undefined) {
            // Only allowed for the first 8 hours of the year: circular shift — use the last 8
            // UTC hours of the same year (31 Dec 16:00–23:00 UTC), which are otherwise unused.
            const wrapped = Date.UTC(year + 1, 0, 1, h) - MYT_OFFSET_HOURS * HOUR_MS
            v = byUtcHour.get(wrapped)
            if (v === undefined || m !== 0 || d !== 1 || h >= MYT_OFFSET_HOURS) {
              throw new Error(`missing PVGIS hour for MYT ${year}-${m + 1}-${d} ${h}:00`)
            }
          }
          series.push(v)
        }
      }
    }
    if (series.length !== HOURS_PER_YEAR) throw new Error(`built ${series.length} hours for ${year}`)
    out.set(year, series)
  }
  return out
}

const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0)

/** The year whose annual total is closest to the median annual total. */
export function pickRepresentativeYear(years: readonly YearYield[]): YearYield {
  if (years.length === 0) throw new Error('no complete years to choose from')
  const sorted = [...years].sort((a, b) => a.annualKwhPerKwp - b.annualKwhPerKwp)
  const mid = sorted.length / 2
  const median =
    sorted.length % 2
      ? sorted[Math.floor(mid)].annualKwhPerKwp
      : (sorted[mid - 1].annualKwhPerKwp + sorted[mid].annualKwhPerKwp) / 2
  return sorted.reduce((best, y) =>
    Math.abs(y.annualKwhPerKwp - median) < Math.abs(best.annualKwhPerKwp - median) ? y : best,
  )
}

/** Build a SolarSeries from a parsed PVGIS JSON response. */
export function seriesFromPvgisJson(json: unknown, req: PvgisRequest): SolarSeries {
  const hourly = (json as { outputs?: { hourly?: PvgisHourlyRecord[] } })?.outputs?.hourly
  if (!Array.isArray(hourly) || hourly.length === 0) {
    throw new Error('PVGIS response has no outputs.hourly')
  }
  const byYear = toMytYears(hourly)
  const years: YearYield[] = [...byYear].map(([year, s]) => ({ year, annualKwhPerKwp: sum(s) }))
  const rep = pickRepresentativeYear(years)
  return {
    source: 'PVGIS-ERA5',
    lat: req.lat,
    lon: req.lon,
    tiltDeg: req.tiltDeg,
    azimuthDeg: req.azimuthDeg,
    lossPct: req.lossPct ?? PVGIS_DEFAULTS.lossPct,
    mounting: req.mounting ?? PVGIS_DEFAULTS.mounting,
    weatherYear: rep.year,
    annualKwhPerKwp: rep.annualKwhPerKwp,
    hourlyKwhPerKwp: byYear.get(rep.year)!,
    years,
  }
}

export type FetchLike = (url: string) => Promise<{
  ok: boolean
  status: number
  json(): Promise<unknown>
  text(): Promise<string>
}>

export class PvgisHttpError extends Error {
  readonly status: number

  constructor(status: number, detail: string) {
    super(`PVGIS HTTP ${status}${detail ? `: ${detail}` : ''}`)
    this.status = status
  }
}

/** Fetch and convert. Throws with PVGIS's own message on errors (e.g. location over the sea). */
export async function fetchPvgisSeries(req: PvgisRequest, fetchImpl: FetchLike): Promise<SolarSeries> {
  const res = await fetchImpl(buildPvgisUrl(req))
  if (!res.ok) {
    let detail = ''
    try {
      detail = ((await res.json()) as { message?: string })?.message ?? ''
    } catch {
      /* body wasn't JSON */
    }
    throw new PvgisHttpError(res.status, detail)
  }
  return seriesFromPvgisJson(await res.json(), req)
}
