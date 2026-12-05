import { expect, it } from 'vitest'
import { createRealAnalysisProvider, mapCalculatorInput } from '../../src/lib/realSolarAdapter'
import { loadEngine } from '../../src/lib/runHouseholdEngine'
import { createExampleHousehold } from '../../src/lib/smartInputs'
import type { SolarSeries } from '../../src/lib/solarResource'

it.skipIf(!loadEngine)('calculates the editable Raub example through Dev A’s engine with the selected roof geometry', async () => {
  const example = createExampleHousehold()
  const input = mapCalculatorInput(example)
  // Deterministic test weather only. Production obtains hourly observations from the solar service.
  const hourlyKwhPerKwp = Array.from({ length: 8760 }, (_, hour) => hour % 24 >= 8 && hour % 24 < 18 ? 0.4 : 0)
  const solar: SolarSeries = { source: 'PVGIS-ERA5', lat: 3.79, lon: 101.86, tiltDeg: 15, azimuthDeg: 180,
    mounting: 'free', lossPct: 14, weatherYear: 2018, annualKwhPerKwp: 1460, hourlyKwhPerKwp,
    years: [{ year: 2018, annualKwhPerKwp: 1460 }] }
  const provider = createRealAnalysisProvider({ origin: 'https://weather.example', fetcher: async url => {
    expect(new URL(String(url)).search).toBe('?lat=3.79&lon=101.86&tilt=15&azimuth=180')
    return Response.json(solar)
  } })
  const expected = (await loadEngine()).runEngine(input, solar).result.scenarios.mid
  const analysis = await provider(example)
  expect(analysis).toMatchObject({ source: 'engine', annualSavingsRm: expected.year1SavingsRm,
    payback: { status: 'reached', years: expected.simplePaybackYears } })
  const adjusted = await provider({ ...example, quotedPriceMyr: '24000' })
  expect(adjusted?.annualSavingsRm).toBe(analysis?.annualSavingsRm)
  expect(adjusted?.payback).not.toEqual(analysis?.payback)
}, 30_000)
