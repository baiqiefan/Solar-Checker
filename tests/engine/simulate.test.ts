import { describe, expect, it } from 'vitest'
import { billAssumptions, inverterKwac, simulateYear, type YearInput } from '../../src/engine/simulate'
import solar from '../fixtures/solar-kl.json'

const base: YearInput = {
  lon: 101.69,
  systemKwp: 5, phase: 'single', occupancy: 'out_weekdays', airconNightHours: 6,
  monthlyKwh: new Array<number>(12).fill(700),
}
const run = (over: Partial<YearInput> = {}, scenario: 'low' | 'mid' | 'high' = 'mid') =>
  simulateYear({ ...base, ...over }, solar, scenario)

describe('simulateYear', () => {
  it('without solar the bill does not change', () => {
    const r = run({ systemKwp: 0 })
    expect(r.year1SavingsRm).toBe(0)
    expect(r.months.map((m) => m.billBeforeRm)).toEqual(r.months.map((m) => m.billAfterRm))
  })

  it('uses real bill numbers for the month before solar', () => {
    // 690 kWh in May 2026 with 8% service tax
    expect(run({ monthlyKwh: new Array<number>(12).fill(690) }).months[4].billBeforeRm).toBe(296.15)
  })

  it('savings add up and rise low <= mid <= high', () => {
    const [low, mid, high] = (['low', 'mid', 'high'] as const).map((s) => run({}, s))
    for (const r of [low, mid, high]) {
      expect(r.months).toHaveLength(12)
      const total = r.months.reduce((a, m) => a + m.savingsRm!, 0)
      expect(r.year1SavingsRm).toBeCloseTo(total, 6)
    }
    expect(low.year1SavingsRm!).toBeLessThanOrEqual(mid.year1SavingsRm!)
    expect(mid.year1SavingsRm!).toBeLessThanOrEqual(high.year1SavingsRm!)
  })

  it('saves less than the old 1:1 sales pitch', () => {
    const r = run({ systemKwp: 8, phase: 'three' })
    const generation = r.months.reduce((a, m) => a + m.generationKwh, 0)
    const billPerKwh = r.months[0].billBeforeRm! / 700
    expect(r.year1SavingsRm!).toBeLessThan(generation * billPerKwh)
    // Capacity and network (17.4 sen) stay on every imported kWh, so no bill can reach zero.
    for (const m of r.months) {
      expect(m.exportedKwh).toBeGreaterThan(m.importedKwh)
      expect(m.billAfterRm!).toBeGreaterThan(0.174 * m.importedKwh - 0.5)
    }
  })

  it('caps output at the inverter size', () => {
    const gen = (kwac?: number) => run({ inverterKwac: kwac }).months.reduce((a, m) => a + m.generationKwh, 0)
    expect(gen(2)).toBeLessThan(gen(5))
    expect(gen()).toBe(gen(5))
  })

  it('gives null, not a guess, above 1,500 kWh imported', () => {
    const r = run({ monthlyKwh: new Array<number>(12).fill(4000) })
    expect(r.months.some((m) => m.billAfterRm === null)).toBe(true)
    expect(r.year1SavingsRm).toBeNull()
  })

  it('assumes an inverter up to the phase limit and says so', () => {
    expect(inverterKwac({ systemKwp: 8, phase: 'single' })).toBe(5)
    expect(inverterKwac({ systemKwp: 8, phase: 'three' })).toBe(8)
    expect(inverterKwac({ systemKwp: 8, phase: 'single', inverterKwac: 6 })).toBe(6)
    expect(billAssumptions(base).map((a) => a.id)).toContain('bill.inverterKwac')
    expect(billAssumptions({ ...base, inverterKwac: 5 }).map((a) => a.id)).not.toContain('bill.inverterKwac')
  })

  it('refuses Sabah and Sarawak', () => {
    expect(() => run({ lon: 110.35 })).toThrow(/Peninsular/)
  })

  it('warns when the inverter is above the phase limit', () => {
    const ids = (over: Partial<YearInput>) => billAssumptions({ ...base, ...over }).map((a) => a.id)
    expect(ids({ inverterKwac: 6 })).toContain('bill.aboveLimit')
    expect(ids({ inverterKwac: 5 })).not.toContain('bill.aboveLimit')
  })

  it('does not lose part-kWh between meter readings', () => {
    // 600.4 kWh a month reads 600 in January and 601 (above the limit) in February
    const r = run({ systemKwp: 0, monthlyKwh: new Array<number>(12).fill(600.4) })
    expect(r.months[0].billBeforeRm).toBe(215.98)
    expect(r.months[1].billBeforeRm!).toBeGreaterThan(215.98)
  })

  it.each([{ lon: NaN }, { systemKwp: -1 }, { systemKwp: NaN }, { inverterKwac: -1 }])('rejects bad input %j', (bad) => {
    expect(() => run(bad)).toThrow()
  })
})
