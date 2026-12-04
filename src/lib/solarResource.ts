import { AnalysisFailure } from './analysisStatus'
import type { SimInput } from './types'
/** JSON served by GET /api/solar. The integration tests pass this payload to Dev A's engine. */
export interface SolarSeries {
  source: 'PVGIS-ERA5'
  lat: number
  lon: number
  tiltDeg: number
  azimuthDeg: number
  lossPct: number
  mounting: 'free' | 'building'
  weatherYear: number
  annualKwhPerKwp: number
  hourlyKwhPerKwp: number[]
  years: { year: number; annualKwhPerKwp: number }[]
}

type SolarLocation = Pick<SimInput, 'lat' | 'lon' | 'tiltDeg' | 'azimuthDeg'>

const invalid = () => new AnalysisFailure('invalid-result', 'The solar service returned incomplete or mismatched weather data. Please retry.')
const offline = () => new AnalysisFailure('api-unavailable', 'The solar data service could not be reached. Check your connection and retry.')
const nonnegative = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0

export function solarEndpoint(origin: string | undefined, input: SolarLocation): URL {
  if (!origin?.trim()) throw new AnalysisFailure('api-unavailable', 'The solar data service has not been configured for this website.')
  let base: URL
  try { base = new URL(origin) } catch { throw offline() }
  const localHttp = base.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(base.hostname)
  if ((!localHttp && base.protocol !== 'https:') || base.username || base.password || base.pathname !== '/' || base.search || base.hash) {
    throw new AnalysisFailure('api-unavailable', 'The solar data service address is invalid.')
  }
  // Match the service cache grid. Only approximate roof geometry leaves the browser.
  const url = new URL('/api/solar', base.origin)
  url.search = new URLSearchParams({
    lat: String(Math.round(input.lat * 100) / 100), lon: String(Math.round(input.lon * 100) / 100),
    tilt: String(Math.round(input.tiltDeg)), azimuth: String(Math.round(input.azimuthDeg) % 360),
  }).toString()
  return url
}

function parseSeries(value: unknown, query: URLSearchParams): SolarSeries {
  if (!value || typeof value !== 'object') throw invalid()
  const source = value as Partial<SolarSeries>
  const hours = source.hourlyKwhPerKwp
  if (source.source !== 'PVGIS-ERA5' || !Number.isInteger(source.weatherYear)
      || source.lat !== Number(query.get('lat')) || source.lon !== Number(query.get('lon'))
      || source.tiltDeg !== Number(query.get('tilt')) || source.azimuthDeg !== Number(query.get('azimuth'))
      || !nonnegative(source.lossPct) || source.lossPct > 100 || !['free', 'building'].includes(source.mounting ?? '')
      || !Array.isArray(hours) || hours.length !== 8760 || !hours.every(nonnegative)
      || !nonnegative(source.annualKwhPerKwp) || !Array.isArray(source.years)
      || !source.years.every(y => y && Number.isInteger(y.year) && nonnegative(y.annualKwhPerKwp))
      || !source.years.some(y => y.year === source.weatherYear && y.annualKwhPerKwp === source.annualKwhPerKwp)) throw invalid()
  const total = hours.reduce((sum, kwh) => sum + kwh, 0)
  // The endpoint rounds hourly kWh/kWp to 0.001 and its independently summed annual total to 0.1.
  if (Math.abs(total - source.annualKwhPerKwp) > hours.length * 0.0005 + 0.05) throw invalid()
  return source as SolarSeries
}

export async function fetchSolarSeries(url: URL, fetcher: typeof fetch, signal?: AbortSignal): Promise<SolarSeries> {
  signal?.throwIfAborted()
  const controller = new AbortController()
  const abort = () => controller.abort()
  signal?.addEventListener('abort', abort, { once: true })
  // The server allows 60 seconds for a cold PVGIS request; leave time for the response body.
  const timeout = setTimeout(abort, 65_000)
  try {
    const response = await fetcher(url, { signal: controller.signal, credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer' })
    if (!response.ok) throw offline()
    if (!response.headers.get('content-type')?.toLowerCase().includes('application/json')) throw offline()
    let payload: unknown
    try { payload = await response.json() } catch { throw controller.signal.aborted ? offline() : invalid() }
    return parseSeries(payload, url.searchParams)
  } catch (error) {
    signal?.throwIfAborted()
    throw error instanceof AnalysisFailure ? error : offline()
  } finally {
    clearTimeout(timeout)
    signal?.removeEventListener('abort', abort)
  }
}
