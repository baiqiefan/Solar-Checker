import { describe, expect, it } from 'vitest'
import { mockInput, mockSimResult } from '../../src/lib/mock'

describe('mockSimResult', () => {
  const r = mockSimResult()

  it('is labelled as mock', () => {
    expect(r.isMock).toBe(true)
    expect(r.solar.source).toBe('mock')
    expect(r.unverifiedConstants.length).toBeGreaterThan(0)
  })

  it('has a 12-month table for every scenario, in order', () => {
    for (const s of ['low', 'mid', 'high'] as const) {
      expect(r.scenarios[s].months.map((m) => m.month)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
    }
  })

  it('keeps energy balanced in every month', () => {
    for (const m of r.scenarios.mid.months) {
      expect(m.selfConsumedKwh + m.exportedKwh).toBeCloseTo(m.generationKwh, 0)
      expect(m.selfConsumedKwh + m.importedKwh).toBeCloseTo(m.loadKwh, 0)
    }
  })

  it('orders scenarios low < mid < high self-consumption', () => {
    const { low, mid, high } = r.scenarios
    expect(low.selfConsumptionRatio).toBeLessThan(mid.selfConsumptionRatio)
    expect(mid.selfConsumptionRatio).toBeLessThan(high.selfConsumptionRatio)
  })

  it('has a size sweep in 0.5 kWp steps from 1 kWp and a best size from it', () => {
    expect(r.sizeSweep[0].kwp).toBe(1)
    expect(r.sizeSweep[1].kwp - r.sizeSweep[0].kwp).toBe(0.5)
    expect(r.sizeSweep.map((p) => p.kwp)).toContain(r.bestSizeKwp)
  })

  it('echoes the input', () => {
    expect(r.input).toEqual(mockInput)
  })
})
