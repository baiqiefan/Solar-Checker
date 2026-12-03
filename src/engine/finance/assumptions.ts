import type { Assumption, FinanceOptions, SimInput } from '../../lib/types.js'
import { atap } from '../atap/constants.js'
import { req } from '../constant.js'
import { inverterKwac } from '../simulate.js'
import { financeOptions } from './options.js'
import { rebateRm } from './rebate.js'

export function financeAssumptions(input: SimInput): Assumption[] {
  const options = financeOptions(input.finance)
  function knob(key: keyof FinanceOptions, label: string, unit: string): Assumption {
    const value = options[key]
    const source = input.finance?.[key] === undefined ? 'Project finance default' : 'Entered finance assumption'
    return { id: `finance.${key}`, label, value: value ?? 'Left out because no cost was provided', unit, source }
  }
  const term = req(atap.contractYears, 'atap.contractYears')
  const assumptions: Assumption[] = [
    knob('horizonYears', 'Analysis horizon', 'years'),
    knob('degradationPctPerYear', 'Annual decline in panel output', '%/year'),
    knob('tariffEscalationPctPerYear', 'Annual electricity price increase', '%/year'),
    knob('discountRatePct', 'Annual discount rate', '%/year'),
    knob('inverterReplacementYear', 'Year of inverter replacement', 'year'),
    knob('inverterReplacementCostRm', 'Inverter replacement cost', options.inverterReplacementCostRm === undefined ? '' : 'RM'),
    { id: 'finance.degradationModel', label: 'How panel degradation affects savings',
      value: 'Bills are worked out again for every year as panel output falls. Household use and weather stay the same.',
      unit: '', source: 'Project finance model' },
    { id: 'finance.exportCredit', label: 'Export credit ends after this year. Later savings come from solar used at home.',
      value: term, unit: 'years', source: atap.contractYears.source },
    { id: 'finance.sweepPrice', label: 'Price for each size in the sweep',
      value: 'The quoted price per kWp stays constant. Each kWp of panels has 1 kWac of inverter capacity.',
      unit: '', source: 'Project size comparison model' },
    { id: 'finance.applicationFee', label: 'Application fee excluded from the calculation',
      value: req(atap.applicationFees, 'atap.applicationFees'), unit: atap.applicationFees.unit, source: atap.applicationFees.source },
  ]
  if (input.includeRebate) {
    const deadline = req(atap.rebateDeadline, 'atap.rebateDeadline')
    assumptions.push({ id: 'finance.rebate',
      label: `Estimated rebate, subject to eligibility and available funds. Commissioning deadline ${deadline}. Payment is not guaranteed.`,
      value: rebateRm(inverterKwac(input)), unit: 'RM', source: atap.rebateRate.source })
  }
  return assumptions
}
