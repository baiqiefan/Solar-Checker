import type { CalculatorFormValues } from './calculatorForm'
import type { AnalysisProvider, SolarAnalysis } from './solarAnalysis'

/** Fixed worked example. The submitted household and quotation stay separate in the UI. */
export function getDemoResults(_values: CalculatorFormValues): SolarAnalysis {
  return {
    source: 'demo',
    monthlySavingsRm: 180,
    annualSavingsRm: 2160,
    monthlyBillBeforeRm: 320,
    monthlyBillAfterRm: 140,
    billReductionPct: 56.25,
    initialCostRm: 17280,
    payback: { status: 'reached', years: 8 },
    modeledYears: 25,
    projection: [
      { year: 0, grossSavingsRm: 0, netCashFlowRm: -17280 },
      { year: 5, grossSavingsRm: 10800, netCashFlowRm: -6480 },
      { year: 8, grossSavingsRm: 17280, netCashFlowRm: 0 },
      { year: 10, grossSavingsRm: 21600, netCashFlowRm: 4320 },
      { year: 20, grossSavingsRm: 43200, netCashFlowRm: 25920 },
      { year: 25, grossSavingsRm: 54000, netCashFlowRm: 36720 },
    ],
    energy: { generationKwh: 7200, selfConsumedKwh: 4200, exportedKwh: 3000, importedKwh: 2400 },
    assumptions: [
      { label: 'Solar generation', value: 'Fixed annual example. The figures do not use roof measurements or local weather.' },
      { label: 'TNB billing', value: 'The example uses two fixed monthly bills. It applies no electricity tariff.' },
      { label: 'Solar ATAP', value: 'The example applies no export rates, credits or scheme rules.' },
    ],
    sources: ['Solar-Checker demonstration dataset'],
    limitations: [
      'The example projection excludes maintenance, inverter replacement, panel degradation, financing and electricity tariff changes. These can affect a real quotation.',
      'All figures are illustrative. Actual savings and payback depend on your home and installation.',
    ],
    effectiveDates: [],
    warnings: [],
  }
}

/** A future provider can call the engine and pass its output through adaptSimResult. */
export const loadAnalysis: AnalysisProvider = async (values) => getDemoResults(values)
