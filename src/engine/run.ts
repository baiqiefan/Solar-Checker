/**
 * The whole engine in one call: household + quote + solar data -> everything the UI shows.
 * Pure and synchronous (about 1 s, mostly the size sweep). See docs/engine-usage.md.
 */
import type { Assumption, Scenario, ScenarioResult, SimInput, SimResult, UnverifiedConstant } from '../lib/types.js'
import { atap } from './atap/constants.js'
import { unverifiedConstants } from './constant.js'
import { financeAssumptions } from './finance/assumptions.js'
import { buildCashFlows, discountedPayback, irrPct, npv, projectSavings, simplePayback } from './finance/cashflow.js'
import { financeOptions } from './finance/options.js'
import { financeForSystem } from './finance/inverter.js'
import { netCostRm } from './finance/rebate.js'
import { sizeSweep } from './finance/sweep.js'
import { loadAssumptions } from './load/profile.js'
import { quoteFlags } from './quote/flags.js'
import { billAssumptions, inverterKwac, simulateYear } from './simulate.js'
import type { SolarSeries } from './solar/pvgis.js'
import { tariff } from './tariff/constants.js'

/** Running totals since installation, mid scenario. null = cannot be worked out. */
export interface ProjectionPoint {
  year: number
  grossSavingsRm: number | null
  netCashFlowRm: number | null
}

/** Same shape as AnalysisSupplement in src/lib/solarAnalysis.ts. */
export interface EngineSupplement {
  projection: ProjectionPoint[]
  modeledYears: number
  initialCostRm: number
  limitations: string[]
  effectiveDates: string[]
}

export interface EngineOutput {
  result: SimResult
  supplement: EngineSupplement
}

/** Solar data for another roof gives wrong answers that look right, so check it matches. */
function checkSolarMatches(input: SimInput, solar: SolarSeries) {
  const turn = Math.abs(((solar.azimuthDeg - input.azimuthDeg + 540) % 360) - 180)
  const near = (a: number, b: number, tolerance: number) => Math.abs(a - b) <= tolerance + 1e-9
  if (!near(solar.lat, input.lat, 0.005) || !near(solar.lon, input.lon, 0.005)) {
    throw new Error('the solar data is for a different location')
  }
  if (!near(solar.tiltDeg, input.tiltDeg, 0.5) || !near(turn, 0, 0.5)) {
    throw new Error('the solar data is for a different roof angle or direction')
  }
}

function project(yearlySavings: readonly (number | null)[], flows: readonly (number | null)[], growth: number) {
  const points: ProjectionPoint[] = [{ year: 0, grossSavingsRm: 0, netCashFlowRm: flows[0] }]
  yearlySavings.forEach((savings, i) => {
    const last = points[i]
    const flow = flows[i + 1]
    points.push({
      year: i + 1,
      grossSavingsRm: last.grossSavingsRm === null || savings === null ? null : last.grossSavingsRm + savings * growth ** i,
      netCashFlowRm: last.netCashFlowRm === null || flow === null ? null : last.netCashFlowRm + flow,
    })
  })
  return points
}

/** Only constants that can change this result or whether the home can use the scheme. */
function pendingConstants(scenarios: Record<Scenario, ScenarioResult>): UnverifiedConstant[] {
  const above1500 = Object.values(scenarios).some((s) => s.year1SavingsRm === null)
  return [...unverifiedConstants('tariff', tariff), ...unverifiedConstants('atap', atap)].filter(
    (c) =>
      c.id !== 'atap.temporaryThresholdApplies' && // the temporary limit is never used here
      (c.id !== 'atap.exportCreditRateAbove1500' || above1500),
  )
}

function limitations(input: SimInput): string[] {
  const options = financeOptions(input.finance)
  const inverter = options.inverterReplacementYear > options.horizonYears
    ? 'The inverter replacement falls after the years covered, so its cost is not included.'
    : 'One inverter replacement is included. ' + (options.inverterReplacementCostRm === undefined
      ? "Its cost is estimated from one seller's advertised prices."
      : `The cost you entered is RM${options.inverterReplacementCostRm}.`)
  return [
    inverter,
    'Cleaning, maintenance, repairs, loans, insurance and the application fee are left out.',
    'Household use and weather are assumed to stay the same every year.',
    'The hourly use of this home is estimated, not measured.',
    'Whether this home can join Solar ATAP, and whether quota is left, is not checked.',
  ]
}

function effectiveDates(input: SimInput): string[] {
  const dates = [
    `TNB domestic tariff: from ${tariff.energyChargeTier1.effectiveFrom}`,
    `Solar ATAP: from ${atap.exportCreditBasis.effectiveFrom}`,
  ]
  if (input.includeRebate) {
    dates.push(`${atap.rebateProgramme.value} rebate: from ${atap.rebateRate.effectiveFrom} to ${atap.rebateDeadline.value}`)
  }
  return dates
}

function solarAssumptions(solar: SolarSeries): Assumption[] {
  const source = 'PVGIS (European Commission JRC): https://re.jrc.ec.europa.eu/pvg_tools/en/'
  return [
    { id: 'solar.weatherYear', label: 'Weather year used, the closest to a normal year', value: solar.weatherYear, unit: '', source },
    { id: 'solar.loss', label: 'System losses', value: solar.lossPct, unit: '%', source },
  ]
}

export function runEngine(input: SimInput, solar: SolarSeries): EngineOutput {
  if (!Number.isFinite(input.systemKwp) || input.systemKwp <= 0) throw new RangeError('systemKwp must be finite and > 0')
  checkSolarMatches(input, solar)

  const options = financeForSystem(input)
  const growth = 1 + options.tariffEscalationPctPerYear / 100
  const cost = netCostRm({ price: input.systemPriceRm, kwac: inverterKwac(input), includeRebate: input.includeRebate })

  const runScenario = (scenario: Scenario) => {
    const year = simulateYear(input, solar, scenario)
    const yearlySavingsRm = projectSavings(input, solar, scenario, input.finance)
    const flows = buildCashFlows({ yearlySavingsRm, netCostRm: cost, finance: options })
    const result: ScenarioResult = {
      scenario,
      selfConsumptionRatio: year.selfConsumptionRatio,
      months: year.months,
      year1SavingsRm: year.year1SavingsRm,
      simplePaybackYears: simplePayback(flows),
      discountedPaybackYears: discountedPayback(flows, options.discountRatePct),
      npvRm: npv(flows, options.discountRatePct),
      irrPct: irrPct(flows),
    }
    return { result, projection: project(yearlySavingsRm, flows, growth) }
  }
  const low = runScenario('low')
  const mid = runScenario('mid')
  const high = runScenario('high')
  const scenarios = { low: low.result, mid: mid.result, high: high.result }
  const { points, bestSizeKwp } = sizeSweep(input, solar)
  const flags = quoteFlags({ input, scenarios, sizeSweep: points, bestSizeKwp })

  return {
    result: {
      isMock: false,
      input,
      solar: {
        source: solar.source,
        weatherYear: solar.weatherYear,
        annualKwhPerKwp: solar.annualKwhPerKwp,
        annualGenerationKwh: mid.result.months.reduce((a, m) => a + m.generationKwh, 0),
      },
      headline: 'mid',
      scenarios,
      sizeSweep: points,
      bestSizeKwp,
      flags,
      assumptions: [
        ...solarAssumptions(solar),
        ...loadAssumptions(input),
        ...billAssumptions(input),
        ...financeAssumptions(input),
      ],
      unverifiedConstants: pendingConstants(scenarios),
    },
    supplement: {
      projection: mid.projection,
      modeledYears: options.horizonYears,
      initialCostRm: cost,
      limitations: limitations(input),
      effectiveDates: effectiveDates(input),
    },
  }
}
