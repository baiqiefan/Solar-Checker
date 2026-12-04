import { expect, it } from 'vitest'
import { asOf, demoInput, guesses, label, monthlyKwh, sellerExample, sources } from '../../src/engine/demo/package'
import { runEngine } from '../../src/engine/run'
import fixture from '../fixtures/solar-kl.json'

it('describes the advertised package and the home used for the comparison', () => {
  expect(label).toBe('Advertised package, not a real quote')
  expect(asOf).toBe('October 2026')
  expect(sources).toEqual(['https://trexon.my/pricing', 'https://trexon.my/blog/how-much-does-solar-cost-malaysia-2026'])
  expect(monthlyKwh).toEqual(Array(12).fill(716.1))
  expect(demoInput).toEqual({
    lat: 3.14, lon: 101.69, tiltDeg: 20, azimuthDeg: 180, systemKwp: 6.82, inverterKwac: 5,
    phase: 'single', monthlyKwh, occupancy: 'home_all_day', airconNightHours: 6,
    systemPriceRm: 17499, includeRebate: false, quoteClaims: { monthlySavingsRm: 210, paybackYears: 6.9 },
  })
  expect(sellerExample).toMatch(/seller.*716.1.*40%/i)
  expect(guesses.join(' ')).toMatch(/Kuala Lumpur.*20 degrees.*180 degrees.*home all day.*6 hours/)
})

it('runs the advertised package with the Kuala Lumpur solar fixture', () => {
  const { result } = runEngine(demoInput, {
    ...fixture, source: 'PVGIS-ERA5', mounting: 'free', lossPct: 14,
    lat: 3.14, lon: 101.69, tiltDeg: 20, azimuthDeg: 180,
  })
  expect(result.isMock).toBe(false)
  expect(result.scenarios.mid.months).toHaveLength(12)
  expect(result.scenarios.mid.year1SavingsRm).toBeGreaterThan(0)
})
