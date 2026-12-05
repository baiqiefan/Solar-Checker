import type { CalculatorFormValues } from './calculatorForm'
import type { AnalysisOptions } from './analysisStatus'
import type { Flag, MonthRow, QuoteClaims, SimResult } from './types'

export const DEMO_LABEL = 'Demo Data — Illustrative Results Only'

export type Payback =
  | { status: 'reached'; years: number }
  | { status: 'not-reached' | 'unavailable' }

export interface ProjectionPoint {
  year: number
  grossSavingsRm: number | null
  netCashFlowRm: number | null
}

/** Frontend presentation model. All energy totals are year-one kWh. */
export interface SolarAnalysis {
  source: 'demo' | 'engine'
  monthlySavingsRm: number | null
  annualSavingsRm: number | null
  annualSavingsRangeRm?: { low: number; high: number }
  monthlyBillBeforeRm: number | null
  monthlyBillAfterRm: number | null
  billReductionPct: number | null
  initialCostRm: number | null
  npvRm?: number | null
  irrPct?: number | null
  discountedPaybackYears?: number | null
  payback: Payback
  modeledYears: number | null
  projection: ProjectionPoint[]
  energy: {
    generationKwh: number | null
    selfConsumedKwh: number | null
    exportedKwh: number | null
    importedKwh: number | null
  }
  assumptions: { label: string; value: string }[]
  sources: string[]
  limitations: string[]
  effectiveDates: string[]
  flags?: Flag[]
  assessedClaims?: QuoteClaims
  bestSizeKwp?: number | null
  warnings: string[]
}

export type AnalysisProvider = (values: CalculatorFormValues, options?: AnalysisOptions) => Promise<SolarAnalysis | null>

/** Optional data accompanying a SimResult; supplied by the calculation provider. */
export interface AnalysisSupplement {
  projection?: ProjectionPoint[]
  modeledYears?: number
  initialCostRm?: number | null
  limitations?: string[]
  effectiveDates?: string[]
}

const numberDisplay = new Intl.NumberFormat('en-MY', { maximumFractionDigits: 2 })

function finite(value: number | null | undefined): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function nonnegative(value: number | null | undefined): number | null {
  return value != null && value >= 0 ? finite(value) : null
}

export function formatNumber(value: number | null): string {
  return value === null || !Number.isFinite(value) ? 'Unavailable' : numberDisplay.format(value === 0 ? 0 : value)
}

export function formatMoney(value: number | null): string {
  return finite(value) === null ? 'Unavailable' : 'RM ' + formatNumber(value)
}

export function formatPayback(payback: Payback, t = (message: string) => message): string {
  if (payback.status === 'not-reached') return t('No payback within the modeled period')
  if (payback.status !== 'reached' || nonnegative(payback.years) === null) return t('Unavailable')
  return formatNumber(payback.years) + ' ' + t(payback.years === 1 ? 'year' : 'years')
}

type AmountColumn = 'billBeforeRm' | 'billAfterRm' | 'savingsRm' | 'selfConsumedKwh' | 'exportedKwh' | 'importedKwh'

/** Only a complete calendar year can support an annual total or monthly average. */
function annualTotal(rows: MonthRow[], column: AmountColumn): number | null {
  const months = new Set<number>()
  let total = 0
  for (const row of rows) {
    if (!Number.isInteger(row.month) || row.month < 1 || row.month > 12 || months.has(row.month)) return null
    months.add(row.month)
    const amount = row[column]
    if (amount === null || !Number.isFinite(amount) || (column.endsWith('Kwh') && amount < 0)) return null
    total += amount
  }
  return months.size === 12 ? finite(total) : null
}

function averageMonth(rows: MonthRow[], column: AmountColumn): number | null {
  const total = annualTotal(rows, column)
  return total === null ? null : total / 12
}

function readPayback(years: number | null, horizon: number | null, hasFinancialData: boolean): Payback {
  if (years === null) {
    return { status: hasFinancialData && horizon !== null ? 'not-reached' : 'unavailable' }
  }
  if (nonnegative(years) === null) return { status: 'unavailable' }
  if (horizon !== null && years > horizon) return { status: 'not-reached' }
  return { status: 'reached', years }
}

export function adaptSimResult(result: SimResult, supplement: AnalysisSupplement = {}): SolarAnalysis {
  const scenario = result.scenarios[result.headline]
  const before = averageMonth(scenario.months, 'billBeforeRm')
  const after = averageMonth(scenario.months, 'billAfterRm')
  const savings = averageMonth(scenario.months, 'savingsRm')
  const annual = finite(scenario.year1SavingsRm)
  const low = finite(result.scenarios.low.year1SavingsRm)
  const high = finite(result.scenarios.high.year1SavingsRm)
  const requestedHorizon = supplement.modeledYears ?? result.input.finance?.horizonYears
  const horizon = requestedHorizon && Number.isInteger(requestedHorizon) && requestedHorizon > 0 ? requestedHorizon : null
  const warnings = result.unverifiedConstants.map(item => 'Pending verification: ' + item.label)
  const generation = nonnegative(result.solar.annualGenerationKwh)
  let used = annualTotal(scenario.months, 'selfConsumedKwh')
  let exported = annualTotal(scenario.months, 'exportedKwh')
  if (generation !== null && used !== null && exported !== null && Math.abs(used + exported - generation) > 0.01) {
    used = null
    exported = null
    warnings.push('The reported solar energy split does not add up to the generation total.')
  }

  const projection = (supplement.projection ?? []).map(row => ({
    year: row.year, grossSavingsRm: finite(row.grossSavingsRm), netCashFlowRm: finite(row.netCashFlowRm),
  }))
  const validTimeline = projection.every((row, i) => Number.isInteger(row.year) && row.year >= 0
    && (i === 0 ? row.year === 0 : row.year > projection[i - 1].year)
    && (horizon === null || row.year <= horizon))
  if (!validTimeline) warnings.push('The supplied financial projection has an invalid timeline.')

  const sources = new Set(result.assumptions.map(item => item.source).filter(Boolean))
  if (result.solar.source !== 'mock') sources.add(result.solar.source + ' · weather year ' + result.solar.weatherYear)
  return {
    source: result.isMock || result.solar.source === 'mock' ? 'demo' : 'engine',
    monthlySavingsRm: savings, annualSavingsRm: annual,
    annualSavingsRangeRm: low !== null && high !== null && low <= high ? { low, high } : undefined,
    monthlyBillBeforeRm: before, monthlyBillAfterRm: after,
    billReductionPct: before !== null && before > 0 && savings !== null ? finite(savings / before * 100) : null,
    // The shared quote price is before rebates. A net installation cost must come from the engine.
    initialCostRm: supplement.initialCostRm !== undefined ? nonnegative(supplement.initialCostRm)
      : result.input.includeRebate ? null : nonnegative(result.input.systemPriceRm),
    flags: result.flags,
    assessedClaims: result.input.quoteClaims,
    bestSizeKwp: nonnegative(result.bestSizeKwp),
    npvRm: finite(scenario.npvRm),
    irrPct: finite(scenario.irrPct),
    discountedPaybackYears: nonnegative(scenario.discountedPaybackYears),
    payback: readPayback(scenario.simplePaybackYears, horizon, annual !== null && savings !== null
      && (!projection.length || (validTimeline && projection.length === (horizon ?? 0) + 1 && projection.every(row => row.netCashFlowRm !== null)))),
    modeledYears: horizon,
    projection: validTimeline ? projection : [],
    energy: { generationKwh: generation, selfConsumedKwh: used, exportedKwh: exported, importedKwh: annualTotal(scenario.months, 'importedKwh') },
    assumptions: result.assumptions.map(item => ({ label: item.label, value: [String(item.value), item.unit].filter(Boolean).join(' ') })),
    sources: [...sources],
    limitations: supplement.limitations ?? ['Coverage of maintenance, inverter replacement, degradation, financing and tariff changes has not been supplied.'],
    effectiveDates: supplement.effectiveDates ?? [],
    warnings,
  }
}
