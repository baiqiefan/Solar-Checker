/**
 * Vercel Function: GET /api/solar?lat=3.139&lon=101.687&tilt=10&azimuth=180
 *
 * Proxies PVGIS (which sends no CORS header) and returns one representative weather year of
 * hourly PV output per 1 kWp in Malaysia time — see src/engine/solar/pvgis.ts.
 *
 * Caching: lat/lon rounded to 2 decimals (~1 km) and tilt/azimuth to whole degrees, so nearby
 * requests share a cache entry. Vercel's CDN caches the response for a day
 * (s-maxage); the in-memory Map only helps while one instance stays warm.
 * A cold request takes ~20 s (PVGIS returns 10 years of hourly data).
 *
 * The website is on GitHub Pages, so every response (errors too) allows that one origin.
 * The header is fixed, not copied from the request, so the CDN cache cannot mix origins up.
 *
 * Local dev: `npm run dev` does NOT serve this; use `vercel dev`.
 */
import {
  PVGIS_DEFAULTS,
  PvgisHttpError,
  fetchPvgisSeries,
  type PvgisRequest,
  type SolarSeries,
} from '../src/engine/solar/pvgis.js'

// Rough bounding box around Malaysia (Peninsular + Sabah + Sarawak). Keeps the proxy from
// being used as a general PVGIS mirror.
const BOUNDS = { latMin: 0.5, latMax: 7.6, lonMin: 99.5, lonMax: 119.5 }

const CORS = { 'Access-Control-Allow-Origin': 'https://baiqiefan.github.io' }

const memo = new Map<string, SolarSeries>()
const MEMO_MAX = 50
const PVGIS_TIMEOUT_MS = 55_000
const RETRY_DELAY_MS = 500

function num(params: URLSearchParams, key: string, fallback?: number): number | null {
  const raw = params.get(key)?.trim()
  if (raw === undefined || raw === '') return fallback ?? null
  const n = Number(raw)
  return Number.isFinite(n) ? n : null
}

function error(status: number, message: string): Response {
  return Response.json({ error: message }, { status, headers: { ...CORS, 'Cache-Control': 'no-store' } })
}

async function fetchWithRetry(req: PvgisRequest): Promise<SolarSeries> {
  const deadline = Date.now() + PVGIS_TIMEOUT_MS
  const controller = new AbortController()
  const timedOut = new Error('PVGIS took too long to reply')
  const timeout = new Promise<never>((_, reject) => {
    controller.signal.addEventListener('abort', () => reject(timedOut), { once: true })
  })
  const timer = setTimeout(() => controller.abort(timedOut), PVGIS_TIMEOUT_MS)
  const attempt = async () => {
    if (Date.now() >= deadline) throw timedOut
    const series = await Promise.race([
      fetchPvgisSeries(req, url => fetch(url, { signal: controller.signal })), timeout,
    ])
    if (Date.now() >= deadline) throw timedOut
    return series
  }
  try {
    try {
      return await attempt()
    } catch (e) {
      if (e instanceof PvgisHttpError && e.status !== 429 && e.status < 500) throw e
      if (Date.now() + RETRY_DELAY_MS >= deadline) throw e
    }
    await new Promise(resolve => setTimeout(resolve, RETRY_DELAY_MS))
    return await attempt()
  } finally {
    clearTimeout(timer)
  }
}

export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams
  const lat = num(params, 'lat')
  const lon = num(params, 'lon')
  const tilt = num(params, 'tilt', 10)
  const azimuth = num(params, 'azimuth', 180)

  if (lat === null || lon === null) return error(400, 'lat and lon are required numbers')
  if (tilt === null || tilt < 0 || tilt > 90) return error(400, 'tilt must be 0–90 degrees')
  if (azimuth === null || azimuth < 0 || azimuth >= 360) {
    return error(400, 'azimuth must be a compass bearing 0–359 (0 = north, 180 = south)')
  }
  if (lat < BOUNDS.latMin || lat > BOUNDS.latMax || lon < BOUNDS.lonMin || lon > BOUNDS.lonMax) {
    return error(400, 'location must be in Malaysia')
  }

  const req = {
    lat: Math.round(lat * 100) / 100,
    lon: Math.round(lon * 100) / 100,
    tiltDeg: Math.round(tilt),
    azimuthDeg: Math.round(azimuth) % 360,
    startYear: PVGIS_DEFAULTS.representativeFrom,
    endYear: PVGIS_DEFAULTS.representativeTo,
  }
  const key = `${req.lat},${req.lon},${req.tiltDeg},${req.azimuthDeg}`

  let series = memo.get(key)
  if (!series) {
    try {
      series = await fetchWithRetry(req)
    } catch (e) {
      return error(502, `solar data unavailable: ${e instanceof Error ? e.message : String(e)}`)
    }
    if (memo.size >= MEMO_MAX) memo.delete(memo.keys().next().value!)
    memo.set(key, series)
  }

  const body: SolarSeries = {
    ...series,
    annualKwhPerKwp: Math.round(series.annualKwhPerKwp * 10) / 10,
    hourlyKwhPerKwp: series.hourlyKwhPerKwp.map((v) => Math.round(v * 1000) / 1000),
    years: series.years.map((y) => ({ ...y, annualKwhPerKwp: Math.round(y.annualKwhPerKwp * 10) / 10 })),
  }
  return Response.json(body, {
    headers: { ...CORS, 'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800' },
  })
}
