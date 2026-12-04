import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GET } from '../../api/solar'

const call = async (q: string) => {
  const r = await GET(new Request(`http://localhost/api/solar?${q}`))
  return { status: r.status, body: (await r.json()) as { error?: string; weatherYear?: number },
    cache: r.headers.get('cache-control'), origin: r.headers.get('access-control-allow-origin') }
}

describe('GET /api/solar validation', () => {
  it.each([
    ['lon=101.7', /lat and lon/],
    ['lat=3.1&lon=abc', /lat and lon/],
    ['lat=%20%20&lon=101.7', /lat and lon/], // whitespace is "missing", not 0
    ['lat=51.5&lon=-0.1', /Malaysia/],
    ['lat=3.1&lon=101.7&tilt=95', /tilt/],
    ['lat=3.1&lon=101.7&tilt=abc', /tilt/],
    ['lat=3.1&lon=101.7&azimuth=360', /azimuth/],
    ['lat=3.1&lon=101.7&azimuth=-10', /azimuth/],
  ])('%s → 400', async (q, msg) => {
    const r = await call(q)
    expect(r.status).toBe(400)
    expect(r.body.error).toMatch(msg)
    expect(r.cache).toBe('no-store')
  })
})

const origin = 'https://baiqiefan.github.io'
const hourly = Array.from({ length: 8760 }, (_, hour) => {
  const iso = new Date(Date.UTC(2023, 0, 1, hour)).toISOString()
  return { time: iso.slice(0, 10).replaceAll('-', '') + ':' + iso.slice(11, 13) + '30', P: 100 }
})
const success = () => Response.json({ outputs: { hourly } })

describe('GET /api/solar upstream requests', () => {
  const fetch = vi.fn<typeof globalThis.fetch>()
  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('fetch', fetch.mockReset())
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it.each([
    ['network error', 3.11, () => Promise.reject(new Error('offline'))],
    ['HTTP 503', 3.12, () => new Response(null, { status: 503 })],
    ['HTTP 500', 3.21, () => new Response(null, { status: 500 })],
    ['HTTP 429', 3.13, () => new Response(null, { status: 429 })],
    ['invalid JSON', 3.14, () => new Response('{')],
    ['broken download', 3.15, () => new Response(new ReadableStream({ start(c) { c.error(new Error('disconnected')) } }))],
  ] as const)('retries after a %s and caches the successful response', async (_, lat, first) => {
    fetch.mockImplementationOnce(async () => first()).mockImplementationOnce(async () => success())
    const query = `lat=${lat}&lon=101.7`
    const reply = call(query)
    await vi.advanceTimersByTimeAsync(499)
    expect(fetch).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(await reply).toMatchObject({ status: 200, body: { weatherYear: 2023 }, origin })
    expect((await call(query)).status).toBe(200)
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('returns CORS headers on validation errors and skips retries for HTTP 404', async () => {
    expect(await call('lon=101.7')).toMatchObject({ status: 400, origin })
    fetch.mockResolvedValueOnce(new Response('{', { status: 404 }))
    const reply = call('lat=3.16&lon=101.7')
    await vi.advanceTimersByTimeAsync(500)
    expect(await reply).toMatchObject({ status: 502, origin, cache: 'no-store' })
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('returns an uncached 502 with CORS after two failures', async () => {
    fetch.mockRejectedValue(new Error('down'))
    const query = 'lat=3.17&lon=101.7'
    const reply = call(query)
    await vi.advanceTimersByTimeAsync(500)
    expect(await reply).toMatchObject({ status: 502, origin, cache: 'no-store' })
    expect(fetch).toHaveBeenCalledTimes(2)
    fetch.mockResolvedValueOnce(success())
    expect((await call(query)).status).toBe(200)
    expect(fetch).toHaveBeenCalledTimes(3)
  })

  it('accepts a first attempt that takes 35 seconds', async () => {
    fetch.mockImplementationOnce(() => new Promise(resolve => setTimeout(() => resolve(success()), 35_000)))
    const reply = call('lat=3.18&lon=101.7')
    await vi.advanceTimersByTimeAsync(35_000)
    expect((await reply).status).toBe(200)
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it.each([false, true])('stops a stalled download at 55 seconds (retry = %s)', async retry => {
    if (retry) fetch.mockImplementationOnce(() => new Promise((_, reject) => setTimeout(() => reject(Error('down')), 35_000)))
    fetch.mockResolvedValueOnce(new Response(new ReadableStream()))
    const reply = call(`lat=${retry ? 3.19 : 3.20}&lon=101.7`)
    await vi.advanceTimersByTimeAsync(55_000)
    expect(await reply).toMatchObject({ status: 502, origin, cache: 'no-store' })
    expect(fetch.mock.calls.at(-1)?.[1]?.signal?.aborted).toBe(true)
    await vi.advanceTimersByTimeAsync(500)
    expect(fetch).toHaveBeenCalledTimes(retry ? 2 : 1)
  })
})
