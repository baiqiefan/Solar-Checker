import { describe, expect, it, vi } from 'vitest'
import { emptyCalculatorForm, type CalculatorFormValues } from '../../src/lib/calculatorForm'
import { createRealAnalysisProvider, mapCalculatorInput } from '../../src/lib/realSolarAdapter'
import { loadEngine, normalizeEngineOutput, type EngineModule } from '../../src/lib/runHouseholdEngine'
import { fetchSolarSeries, solarEndpoint, type SolarSeries } from '../../src/lib/solarResource'

const form: CalculatorFormValues = {
  ...emptyCalculatorForm, location: 'Kuala Lumpur', latitude: '3.14', longitude: '101.69', tiltDeg: '10', azimuthDeg: '180',
  monthlyKwh: Array<string>(12).fill('700'), phase: 'single', daytimeUsage: 'low', airconNightHours: '6',
  quotedSystemSizeKwp: '5', quotedPriceMyr: '20,000', inverterKwac: '5', includeRebate: 'no',
}
const origin = 'https://weather.example'
const noSun: SolarSeries = {
  source: 'PVGIS-ERA5', lat: 3.14, lon: 101.69, tiltDeg: 10, azimuthDeg: 180, lossPct: 14,
  mounting: 'free', weatherYear: 2018, annualKwhPerKwp: 0, hourlyKwhPerKwp: Array<number>(8760).fill(0),
  years: [{ year: 2018, annualKwhPerKwp: 0 }],
}

describe('household mapping', () => {
  it('preserves units, zero readings, month order, absolute quoted price and optional claims', () => {
    const readings = ['0', '1,010', '400.5', ...form.monthlyKwh.slice(3)]
    expect(mapCalculatorInput({ ...form, monthlyKwh: readings, monthlyBillMyr: '123', claimedMonthlySavingsMyr: '0',
      claimedPaybackYears: '8.5', daytimeUsage: 'medium', includeRebate: 'yes' })).toEqual({
      lat: 3.14, lon: 101.69, tiltDeg: 10, azimuthDeg: 180, systemKwp: 5, inverterKwac: 5, systemPriceRm: 20_000,
      phase: 'single', occupancy: 'work_from_home', airconNightHours: 6, monthlyKwh: [0, 1010, 400.5, ...Array<number>(9).fill(700)],
      includeRebate: true, quoteClaims: { monthlySavingsRm: 0, paybackYears: 8.5 },
    })
    const mapped = mapCalculatorInput({ ...form, inverterKwac: '', daytimeUsage: 'high' })
    expect(mapped.occupancy).toBe('home_all_day')
    expect(mapped).not.toHaveProperty('inverterKwac')
    expect(mapped).not.toHaveProperty('quoteClaims')
  })

  it('requires measured consumption, supported location, roof and electrical data', () => {
    for (const fields of [{ monthlyKwh: [] }, { monthlyKwh: ['-1', ...form.monthlyKwh.slice(1)] },
      { longitude: '110' }, { phase: '' as const }, { tiltDeg: '91' }, { airconNightHours: '15' }]) {
      expect(() => mapCalculatorInput({ ...form, ...fields })).toThrow(expect.objectContaining({ code: 'missing-input' }))
    }
  })
})

describe('solar service and engine failures', () => {
  const input = { lat: 3.1412, lon: 101.691, tiltDeg: 10.1, azimuthDeg: 179.8 }
  const url = solarEndpoint(origin, input)
  const neverRun = vi.fn(async () => { throw Error('Should not reach the engine') })

  it('sends rounded geometry only and uses neither credentials nor referring URL', async () => {
    expect(url.toString()).toBe(origin + '/api/solar?lat=3.14&lon=101.69&tilt=10&azimuth=180')
    const fetcher = vi.fn(async () => Response.json(noSun))
    await expect(fetchSolarSeries(url, fetcher)).resolves.toEqual(noSun)
    expect(fetcher).toHaveBeenCalledWith(url, expect.objectContaining({ credentials: 'omit', referrerPolicy: 'no-referrer' }))
    for (const unsafe of ['http://weather.example', 'https://alice:password@weather.example', 'https://weather.example/?secret=1']) {
      expect(() => solarEndpoint(unsafe, input)).toThrow(expect.objectContaining({ code: 'api-unavailable' }))
    }
  })

  it('stops before the network when the build has no engine', async () => {
    const fetcher = vi.fn()
    await expect(createRealAnalysisProvider({ origin, fetcher, engine: null })(form)).rejects.toMatchObject({ code: 'engine-unavailable' })
    expect(fetcher).not.toHaveBeenCalled()
  })

  it.each([
    ['HTTP failure', async () => new Response('upstream error', { status: 502 }), 'api-unavailable'],
    ['invalid media type', async () => new Response('<html></html>'), 'api-unavailable'],
    ['network disconnected', async () => { throw TypeError('offline') }, 'api-unavailable'],
    ['wrong roof', async () => Response.json({ ...noSun, tiltDeg: 40 }), 'invalid-result'],
    ['missing hours', async () => Response.json({ ...noSun, hourlyKwhPerKwp: [1] }), 'invalid-result'],
    ['wrong annual yield', async () => Response.json({ ...noSun, annualKwhPerKwp: 900 }), 'invalid-result'],
  ] as const)('reports %s without substituting another result', async (_name, fetcher, code) => {
    const provider = createRealAnalysisProvider({ origin, fetcher, engine: neverRun })
    await expect(provider(form)).rejects.toMatchObject({ code })
    expect(neverRun).not.toHaveBeenCalled()
  })

  it('aborts a stalled weather request when the service times out', async () => {
    vi.useFakeTimers()
    try {
      const stalled: typeof fetch = async (_request, init) => new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new Error('aborted')), { once: true })
      })
      const rejected = expect(fetchSolarSeries(url, stalled)).rejects.toMatchObject({ code: 'api-unavailable' })
      await vi.advanceTimersByTimeAsync(65_000)
      await rejected
    } finally { vi.useRealTimers() }
  })

  it('reports engine exceptions or malformed output with safe codes', async () => {
    const fetcher = async () => Response.json(noSun)
    const broken = createRealAnalysisProvider({ origin, fetcher, engine: async () => ({ runEngine: () => { throw Error('internal') } }) })
    await expect(broken(form)).rejects.toMatchObject({ code: 'calculation-failed' })
    const bad = createRealAnalysisProvider({ origin, fetcher, engine: async () => ({ runEngine: () => ({} as ReturnType<EngineModule['runEngine']>) }) })
    await expect(bad(form)).rejects.toMatchObject({ code: 'invalid-result' })
  })
})

const fixtureFiles = import.meta.glob<SolarSeries>('../fixtures/solar-kl.json', { import: 'default' })
describe.skipIf(!loadEngine)('Dev A engine integration with the recorded KL weather year', () => {
  it('matches the same engine run for headline bills, year-one energy, each projection point and payback', async () => {
    const fixture = await fixtureFiles['../fixtures/solar-kl.json']()
    const module = await loadEngine()
    const input = mapCalculatorInput(form)
    const { result, supplement } = module.runEngine(input, fixture)
    const stages: string[] = []
    const fetcher = vi.fn(async () => Response.json(fixture))
    const analysis = await createRealAnalysisProvider({ origin, fetcher })(form, { onStage: stage => stages.push(stage) })
    const mid = result.scenarios.mid
    expect(stages).toEqual(['loading-solar', 'calculating'])
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(analysis).toMatchObject({
      source: 'engine', annualSavingsRm: mid.year1SavingsRm,
      monthlyBillBeforeRm: mid.months.reduce((a, m) => a + m.billBeforeRm!, 0) / 12,
      monthlyBillAfterRm: mid.months.reduce((a, m) => a + m.billAfterRm!, 0) / 12,
      monthlySavingsRm: mid.months.reduce((a, m) => a + m.savingsRm!, 0) / 12,
      energy: { generationKwh: result.solar.annualGenerationKwh,
        selfConsumedKwh: mid.months.reduce((a, m) => a + m.selfConsumedKwh, 0),
        exportedKwh: mid.months.reduce((a, m) => a + m.exportedKwh, 0),
        importedKwh: mid.months.reduce((a, m) => a + m.importedKwh, 0) },
      projection: supplement.projection, initialCostRm: supplement.initialCostRm, modeledYears: supplement.modeledYears,
      payback: { status: 'reached', years: mid.simplePaybackYears }, npvRm: mid.npvRm, irrPct: mid.irrPct,
      discountedPaybackYears: mid.discountedPaybackYears, limitations: supplement.limitations, effectiveDates: supplement.effectiveDates,
    })
    // Corrupted energy or provenance must invalidate the entire result at the production boundary.
    result.scenarios.mid.months[0].exportedKwh += 10
    expect(() => normalizeEngineOutput({ result, supplement }, input, fixture)).toThrow(expect.objectContaining({ code: 'invalid-result' }))
  }, 30_000)

  it('preserves zero savings and no payback independently of pending model constants', async () => {
    const input = mapCalculatorInput(form)
    const output = (await loadEngine()).runEngine(input, noSun)
    expect(output.result.scenarios.mid.year1SavingsRm).toBe(0)
    expect(output.result.scenarios.mid.simplePaybackYears).toBeNull()
    expect(normalizeEngineOutput(output, input, noSun)).toMatchObject({ annualSavingsRm: 0, monthlySavingsRm: 0, payback: { status: 'not-reached' } })
  }, 30_000)
})
