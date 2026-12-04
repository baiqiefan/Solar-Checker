import type { Assumption, FinanceOptions, SimInput } from '../../lib/types.js'
import { atap } from '../atap/constants.js'
import { req } from '../constant.js'
import { inverterKwac } from '../simulate.js'
import { financeForSystem, inverterPriceMonth, inverterPriceSource, largestListedKwac } from './inverter.js'
import { packagePriceSource } from './packagePrices.js'
import { rebateRm } from './rebate.js'

export function financeAssumptions(input: SimInput): Assumption[] {
  const options = financeForSystem(input)
  const estimated = input.finance?.inverterReplacementCostRm === undefined
  const scaled = estimated && inverterKwac(input) > largestListedKwac
  function knob(key: keyof FinanceOptions, label: string, unit: string, estimateSource?: string): Assumption {
    const value = options[key]
    const source = input.finance?.[key] === undefined ? estimateSource ?? 'Project finance default' : 'Entered finance assumption'
    return { id: `finance.${key}`, label, value, unit, source }
  }
  const term = req(atap.contractYears, 'atap.contractYears')
  const assumptions: Assumption[] = [
    knob('horizonYears', 'Analysis horizon', 'years'),
    knob('degradationPctPerYear', 'Annual decline in panel output', '%/year'),
    knob('tariffEscalationPctPerYear', 'Annual electricity price increase', '%/year'),
    knob('discountRatePct', 'Annual discount rate', '%/year'),
    knob('inverterReplacementYear', 'Year of inverter replacement', 'year'),
    knob('inverterReplacementCostRm', 'Inverter replacement cost' + (scaled ? `, scaled up from ${largestListedKwac} kW` : ''), 'RM',
      `Estimate from one seller's advertised prices, including installation. Trexon, ${inverterPriceMonth}. ${inverterPriceSource}`),
    { id: 'finance.degradationModel', label: 'How panel degradation affects savings',
      value: 'Bills are worked out again for every year as panel output falls. Household use and weather stay the same.',
      unit: '', source: 'Project finance model' },
    { id: 'finance.exportCredit', label: 'Export credit ends after this year. Later savings come from solar used at home.',
      value: term, unit: 'years', source: atap.contractYears.source },
    { id: 'finance.sweepPrice', label: 'How we price other system sizes',
      value: 'We use one seller’s package prices to estimate a fixed cost plus a cost per kWp, then adjust both to match your quote. ' +
        'Below 5.58 kWp or above 14.88 kWp, we extend that estimate beyond the seller’s list, so prices are less certain. ' +
        'Other sizes use 1 kW of inverter capacity per kWp. ' +
        (estimated ? `Each inverter replacement uses the price for the next size that fits. Above ${largestListedKwac} kW the price is scaled up in proportion to size.`
          : 'Every size uses the replacement cost you entered.'),
      unit: '', source: packagePriceSource },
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
