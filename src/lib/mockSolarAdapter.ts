import type { CalculatorFormValues } from './calculatorForm'

/** Display values for the product dashboard. Dev A's engine contract is separate. */
export interface SolarResults {
  disclosure: string
  explanation: string
  monthlySavingsMyr: number
  annualSavingsMyr: number
  monthlyBillBeforeMyr: number
  monthlyBillAfterMyr: number
  paybackYears: number
}

/** All amounts are fixed examples. The adapter deliberately ignores the answers. */
export function getDemoResults(_values: CalculatorFormValues): SolarResults {
  return {
    disclosure: 'Demo Data — Illustrative Results Only',
    explanation: 'These fixed examples show how the dashboard will look. They use no household or quotation details from your form.',
    monthlySavingsMyr: 180,
    annualSavingsMyr: 2160,
    monthlyBillBeforeMyr: 320,
    monthlyBillAfterMyr: 140,
    paybackYears: 8,
  }
}
