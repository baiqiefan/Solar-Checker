import { afterEach, describe, expect, it, vi } from 'vitest'
import { GET } from '../../api/solar'

// Only validation paths here — they return before any network call.
const call = async (q: string) => {
  const r = await GET(new Request(`http://localhost/api/solar?${q}`))
  return { status: r.status, body: (await r.json()) as { error?: string }, cache: r.headers.get('cache-control') }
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

describe('GET /api/solar from the GitHub Pages site', () => {
  afterEach(() => vi.unstubAllGlobals())
  const allowed = async (q: string) => {
    const r = await GET(new Request(`http://localhost/api/solar?${q}`))
    return [r.status, r.headers.get('access-control-allow-origin')]
  }

  it('allows the site on validation errors and upstream failures', async () => {
    expect(await allowed('lon=101.7')).toEqual([400, 'https://baiqiefan.github.io'])
    vi.stubGlobal('fetch', async () => {
      throw new Error('down')
    })
    expect(await allowed('lat=3.1&lon=101.7')).toEqual([502, 'https://baiqiefan.github.io'])
  })
})
