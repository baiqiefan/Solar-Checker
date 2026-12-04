/**
 * FAKE result so the UI can be built before the engine exists.
 * Every number here is made up (but internally consistent and plausible in shape).
 * `isMock: true` — the UI must label it. Do not use these numbers for anything real.
 */
import type {
  MonthRow,
  Scenario,
  ScenarioResult,
  SimInput,
  SimResult,
  SizeSweepPoint,
} from './types'

export const mockInput: SimInput = {
  lat: 3.139,
  lon: 101.687,
  tiltDeg: 10,
  azimuthDeg: 180,
  systemKwp: 8,
  phase: 'single',
  monthlyKwh: [520, 500, 580, 610, 640, 600, 590, 600, 580, 570, 540, 530],
  occupancy: 'out_weekdays',
  airconNightHours: 6,
  systemPriceRm: 28000,
  includeRebate: false,
  quoteClaims: { annualYieldKwh: 12000, monthlySavingsRm: 320, paybackYears: 4 },
}

// Fake shapes (not from any data source).
const FAKE_KWH_PER_KWP_BY_MONTH = [104, 108, 118, 112, 110, 104, 106, 108, 104, 102, 94, 96]
const FAKE_PRICE_PER_KWH = 0.45
const FAKE_EXPORT_CREDIT_PER_KWH = 0.25
const SELF_USE: Record<Scenario, number> = { low: 0.3, mid: 0.42, high: 0.55 }

const round = (x: number, dp = 0) => Math.round(x * 10 ** dp) / 10 ** dp

function months(input: SimInput, selfUseShare: number): MonthRow[] {
  return input.monthlyKwh.map((loadKwh, i) => {
    const generationKwh = FAKE_KWH_PER_KWP_BY_MONTH[i] * input.systemKwp
    const selfConsumedKwh = Math.min(generationKwh * selfUseShare, loadKwh)
    const exportedKwh = generationKwh - selfConsumedKwh
    const importedKwh = loadKwh - selfConsumedKwh
    const billBeforeRm = loadKwh * FAKE_PRICE_PER_KWH
    const billAfterRm = Math.max(
      0,
      importedKwh * FAKE_PRICE_PER_KWH - exportedKwh * FAKE_EXPORT_CREDIT_PER_KWH,
    )
    return {
      month: i + 1,
      loadKwh: round(loadKwh),
      generationKwh: round(generationKwh),
      selfConsumedKwh: round(selfConsumedKwh),
      exportedKwh: round(exportedKwh),
      importedKwh: round(importedKwh),
      billBeforeRm: round(billBeforeRm, 2),
      billAfterRm: round(billAfterRm, 2),
      savingsRm: round(billBeforeRm - billAfterRm, 2),
    }
  })
}

function scenario(input: SimInput, s: Scenario): ScenarioResult {
  const rows = months(input, SELF_USE[s])
  const gen = rows.reduce((a, r) => a + r.generationKwh, 0)
  const self = rows.reduce((a, r) => a + r.selfConsumedKwh, 0)
  const year1 = rows.reduce((a, r) => a + (r.savingsRm ?? 0), 0)
  const payback = input.systemPriceRm / year1
  return {
    scenario: s,
    selfConsumptionRatio: round(self / gen, 3),
    months: rows,
    year1SavingsRm: round(year1, 2),
    simplePaybackYears: round(payback, 1),
    discountedPaybackYears: round(payback * 1.25, 1),
    npvRm: round(year1 * 15 - input.systemPriceRm),
    irrPct: round(100 / payback - 1.5, 1),
  }
}

function sweep(input: SimInput): SizeSweepPoint[] {
  const pricePerKwp = input.systemPriceRm / input.systemKwp
  const points: SizeSweepPoint[] = []
  for (let kwp = 1; kwp <= 10; kwp += 0.5) {
    const r = scenario({ ...input, systemKwp: kwp }, 'mid')
    const priceRm = round(pricePerKwp * kwp)
    points.push({
      kwp,
      priceRm,
      npvRm: round((r.year1SavingsRm ?? 0) * 15 - priceRm),
      simplePaybackYears: round(priceRm / (r.year1SavingsRm ?? 1), 1),
      year1SavingsRm: r.year1SavingsRm,
    })
  }
  return points
}

export function mockSimResult(input: SimInput = mockInput): SimResult {
  const scenarios = {
    low: scenario(input, 'low'),
    mid: scenario(input, 'mid'),
    high: scenario(input, 'high'),
  }
  const sizeSweep = sweep(input)
  const best = sizeSweep.reduce((a, b) => ((b.npvRm ?? -Infinity) > (a.npvRm ?? -Infinity) ? b : a))
  const annualKwhPerKwp = FAKE_KWH_PER_KWP_BY_MONTH.reduce((a, b) => a + b, 0)
  return {
    isMock: true,
    input,
    solar: {
      source: 'mock',
      weatherYear: 2023,
      annualKwhPerKwp,
      annualGenerationKwh: annualKwhPerKwp * input.systemKwp,
    },
    headline: 'mid',
    scenarios,
    sizeSweep,
    bestSizeKwp: best.kwp,
    flags: [
      {
        id: 'savings_assume_full_offset',
        severity: 'critical',
        title: 'Savings assume every solar kWh is worth the full bill price',
        explanation:
          'Under Solar ATAP, solar you export is credited at a lower rate than what you pay to import. ' +
          'The quoted savings look like they assume every kWh offsets your bill 1:1 (old NEM maths).',
        questionForInstaller:
          'How much of the generation did you assume we use ourselves, and what rate did you use for exported kWh?',
      },
      {
        id: 'system_larger_than_optimal',
        severity: 'warning',
        title: 'The system is bigger than the best-value size',
        explanation:
          'A smaller system would give you a better return because less of its output would be exported at the lower rate.',
        questionForInstaller: 'Can you quote a smaller system as well, so we can compare?',
      },
      {
        id: 'yield_above_sanity_range',
        severity: 'warning',
        title: 'Claimed generation is higher than expected for this location',
        explanation:
          'The quote claims more kWh per kWp per year than satellite weather data suggests for your area.',
        questionForInstaller: 'What irradiance data and losses did you use to estimate the yearly generation?',
      },
    ],
    assumptions: [
      { id: 'mock', label: 'This is mock data', value: true, unit: '', source: 'src/lib/mock.ts' },
    ],
    unverifiedConstants: [
      {
        id: 'mock.all',
        label: 'All numbers on this page are mock data',
        source: 'src/lib/mock.ts',
      },
    ],
  }
}
