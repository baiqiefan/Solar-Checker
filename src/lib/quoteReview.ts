import { localizeQuoteModelText } from './locales/quote'
import { translator, type Translate } from './i18n'
import type { AnalysisState } from './analysisRequest'
import { quoteNumber, type QuoteValues } from './quoteForm'
import { formatMoney, formatNumber, formatPayback, type SolarAnalysis } from './solarAnalysis'

export type QuoteEstimate =
  | Exclude<AnalysisState, { status: 'ready' }>
  | { status: 'outdated' }
  | { status: 'engine' | 'demo'; analysis: SolarAnalysis }

export interface Finding {
  category: 'Consistent' | 'Needs Clarification' | 'Potential Inconsistency' | 'Information Missing' | 'Independent Estimate Pending'
  title: string
  explanation: string
  evidence: string
  why: string
  question: string
}

export interface Comparison {
  label: string
  claim: string
  estimate: string
  absoluteDifference: string
  percentageDifference: string
  warrantsClarification: boolean
  explanation: string
}

interface CostItem {
  label: string
  amount: number | null
}

interface CostBreakdown {
  items: CostItem[]
  total: number | null
  itemized: number
  remainder: number | null
  complete: boolean
}

const costFields = [
  ['panelCostRm', 'Solar panels'],
  ['inverterCostRm', 'Inverter'],
  ['labourCostRm', 'Installation and labour'],
  ['batteryCostRm', 'Battery'],
  ['otherFeesRm', 'Other fees'],
] as const

function getCosts(quote: QuoteValues): CostBreakdown {
  const items = costFields.map(([field, label]) => ({ label, amount: quoteNumber(quote[field]) }))
  const total = quoteNumber(quote.totalRm)
  const itemized = items.reduce((sum, item) => sum + (item.amount ?? 0), 0)
  const anyEntered = items.some(item => item.amount !== null)
  const complete = items.every((item, i) => item.amount !== null
    || (costFields[i][0] === 'batteryCostRm' && quote.batteryIncluded === 'no'))
  return {
    items, total, itemized, complete,
    remainder: total !== null && anyEntered ? Number((total - itemized).toFixed(2)) : null,
  }
}

// A figure printed as a whole unit can have been rounded by half a unit;
// a figure printed with two decimal places can have been rounded by 0.005.
function halfUnit(text: string) {
  const decimals = text.trim().split('.')[1]?.length ?? 0
  return 0.5 * 10 ** -decimals
}

function withinRounding(actual: number, expected: number, tolerance: number) {
  const floatError = Number.EPSILON * Math.max(1, Math.abs(actual), Math.abs(expected)) * 4
  return Math.abs(actual - expected) <= tolerance + floatError
}

function checkFinance(q: QuoteValues, bill: number | null, costs: CostBreakdown, t: Translate): Finding[] {
  const findings: Finding[] = []
  const monthly = quoteNumber(q.monthlySavingsRm)
  const annual = quoteNumber(q.annualSavingsRm)
  const years = quoteNumber(q.paybackYears)

  if (monthly !== null && annual !== null) {
    const equal = withinRounding(annual, monthly * 12, halfUnit(q.annualSavingsRm) + 12 * halfUnit(q.monthlySavingsRm))
    findings.push({
      category: equal ? 'Consistent' : 'Potential Inconsistency',
      title: 'Monthly and annual savings',
      explanation: equal ? 'The annual claim agrees with twelve months of claimed savings within rounding.'
        : 'The annual claim differs from twelve times the monthly claim beyond rounding.',
      evidence: t('{monthly} per month × 12 = {total}. Annual claim: {annual}.', { monthly: formatMoney(monthly), total: formatMoney(monthly * 12), annual: formatMoney(annual) }),
      why: 'This check assumes the monthly figure represents an average month.',
      question: equal ? 'Keep the two savings figures with the quote.' : 'Is the monthly saving an annual average or a particular month, and how did you calculate the annual saving?',
    })
  } else if (monthly === null && annual === null) {
    findings.push({
      category: 'Information Missing', title: 'Electricity savings claim',
      explanation: 'No monthly or annual savings amount was entered.', evidence: 'Monthly and annual savings: not provided.',
      why: 'A written savings claim can be compared with its assumptions and a future independent calculation.',
      question: 'What electricity savings do you expect, and which household usage assumptions did you use?',
    })
  }

  if (years !== null && annual !== null && costs.total !== null && costs.total > 0) {
    const total = costs.total
    const tolerance = halfUnit(q.totalRm) + years * halfUnit(q.annualSavingsRm)
      + annual * halfUnit(q.paybackYears) + halfUnit(q.annualSavingsRm) * halfUnit(q.paybackYears)
    const equal = annual > 0 && withinRounding(total, annual * years, tolerance)
    const evidence = annual > 0
      ? t('{price} ÷ {annual} per year = {years} years.', { price: formatMoney(total), annual: formatMoney(annual), years: formatNumber(total / annual) })
      : t('Quoted price: {price}. Annual savings claim: RM 0.', { price: formatMoney(total) })
    findings.push({
      category: equal ? 'Consistent' : 'Potential Inconsistency', title: 'Simple-payback arithmetic',
      explanation: annual === 0 ? 'Zero annual savings cannot recover a positive quoted price under simple payback.'
        : equal ? 'The payback claim agrees with price divided by stated annual savings within rounding.'
          : 'The payback claim differs from price divided by the stated annual savings.',
      evidence: evidence + ' ' + t('Claimed payback: {years} years.', { years: formatNumber(years) }),
      why: 'This checks the installer’s arithmetic assuming constant savings. Rebates, financing, changing costs or other benefits could explain a different period.',
      question: equal ? 'Keep a record of the assumptions behind the quoted period.'
        : 'Which cost, savings, rebates and other assumptions did you use to calculate the claimed payback?',
    })
  } else if (years !== null && annual === null) {
    findings.push({
      category: 'Needs Clarification', title: 'Annual savings behind payback',
      explanation: 'The quote gives a payback period without the annual savings used to calculate it.',
      evidence: t('Payback: {years} years. Annual savings: not provided.', { years: formatNumber(years) }),
      why: 'The annual figure is needed to check simple-payback arithmetic.',
      question: 'Which annual savings and upfront price did you use for the payback period?',
    })
  }

  if (monthly !== null && bill !== null && Number.isFinite(bill) && bill >= 0 && monthly > bill) {
    findings.push({
      category: 'Needs Clarification', title: 'Savings above the household bill',
      explanation: 'The claimed monthly saving exceeds the monthly electricity bill you supplied.',
      evidence: t('Savings claim: {saving}. Household bill: {bill}.', { saving: formatMoney(monthly), bill: formatMoney(bill) }),
      why: 'The installer may be counting export credits, incentives or a different billing period.',
      question: 'Which bill period, export credits or incentives account for savings above my current bill?',
    })
  }

  if (costs.remainder !== null && (costs.complete || costs.remainder < -0.01)) {
    // Monetary line items are reconciled to the nearest sen. Allow one sen for rounding.
    const equal = Math.abs(costs.remainder) <= 0.01
    findings.push({
      category: equal ? 'Consistent' : 'Potential Inconsistency', title: 'Itemized installation costs',
      explanation: equal ? 'The entered cost lines reconcile with the quoted total within one sen.'
        : 'The entered cost lines sum to a different amount from the quoted total.',
      evidence: t('Itemized: {items}. Quoted total: {total}.', { items: formatMoney(costs.itemized), total: formatMoney(costs.total) }),
      why: 'An adjustment, discount, tax or duplicated charge can explain a difference.',
      question: equal ? 'Keep the itemized cost breakdown.' : 'Which charge, discount or adjustment explains the difference between the cost lines and the total?',
    })
  }
  if (!costs.complete) {
    findings.push({
      category: 'Information Missing', title: 'Itemized cost breakdown',
      explanation: 'Some applicable cost lines have no entered amount.',
      evidence: t('{items}: not provided.', { items: costs.items.filter(item => item.amount === null && !(item.label === 'Battery' && q.batteryIncluded === 'no')).map(item => t(item.label)).join(', ') }),
      why: 'A blank cost could be bundled into another line. It does not establish a zero price.',
      question: 'Can you itemize the equipment, labour and other fees and identify anything bundled into another line?',
    })
  }
  return findings
}

function checkSpecifications(q: QuoteValues, t: Translate): Finding[] {
  const findings: Finding[] = []
  const capacity = quoteNumber(q.systemKwp)
  const count = quoteNumber(q.panelCount)
  const watts = quoteNumber(q.panelWp)
  if (capacity !== null && capacity > 0 && count !== null && watts !== null && count > 0 && watts > 0) {
    const panelKwp = count * watts / 1000
    const equal = withinRounding(panelKwp, capacity, halfUnit(q.systemKwp) + count * halfUnit(q.panelWp) / 1000)
    findings.push({
      category: equal ? 'Consistent' : 'Potential Inconsistency', title: 'Panel capacity',
      explanation: equal ? 'Panel count and wattage agree with the stated system capacity within rounding.'
        : 'The panels’ combined DC rating differs from the stated system capacity beyond rounding.',
      evidence: t('{count} panels × {watts} Wp = {capacity} kWp. Stated: {stated} kWp.', { count: formatNumber(count), watts: formatNumber(watts), capacity: formatNumber(panelKwp), stated: formatNumber(capacity) }),
      why: 'DC panel capacity and AC inverter capacity measure different things.',
      question: equal ? 'Keep the panel specification sheet.' : 'Is the quoted capacity the DC panel rating or the AC inverter rating, and which panels are included?',
    })
  }
  const missingEquipment = [
    !q.panelBrand.trim() && 'panel brand', !q.inverter.trim() && 'inverter brand and model',
    count === null && 'panel count', watts === null && 'panel wattage',
  ].filter((item): item is string => Boolean(item)).map(item => t(item))
  if (missingEquipment.length) {
    findings.push({
      category: 'Information Missing', title: 'Equipment specifications',
      explanation: 'Some equipment specifications were not entered.', evidence: t('Missing: {items}.', { items: missingEquipment.join(', ') }),
      why: 'The equipment list helps identify what will be installed and verify the panel rating.',
      question: t('Can you provide the {items} and the corresponding equipment datasheets?', { items: missingEquipment.join(', ') }),
    })
  }
  if (q.batteryIncluded === 'yes' && quoteNumber(q.batteryKwh) === null) {
    findings.push({
      category: 'Information Missing', title: 'Battery capacity',
      explanation: 'A battery is included, but its capacity is unspecified.', evidence: 'Battery included: yes. Capacity: not provided.',
      why: 'Stored energy in kWh helps distinguish battery systems with different usable capacities.',
      question: 'What are the battery’s model and usable capacity in kWh?',
    })
  }
  if (q.batteryIncluded === 'no' && (quoteNumber(q.batteryCostRm) ?? 0) > 0) {
    findings.push({
      category: 'Potential Inconsistency', title: 'Battery charge without a battery',
      explanation: 'A positive battery cost was entered although the battery is marked as excluded.',
      evidence: t('Battery excluded. Battery cost: {cost}.', { cost: formatMoney(quoteNumber(q.batteryCostRm)) }),
      why: 'The cost might be a separately priced option.',
      question: 'Is the battery an optional extra, and is its cost included in the installation total?',
    })
  }
  if (q.batteryIncluded === 'unknown') {
    findings.push({
      category: 'Needs Clarification', title: 'Battery inclusion',
      explanation: 'It is unclear whether a battery is included.', evidence: 'Battery inclusion: unknown.',
      why: 'A battery can change both the equipment supplied and the upfront price.',
      question: 'Does the quoted price include a battery or only a battery-ready inverter?',
    })
  }
  return findings
}

function checkTerms(q: QuoteValues, t: Translate): Finding[] {
  const findings: Finding[] = []
  const warrantyItems = [
    ['panel product', q.productWarrantyYears], ['panel performance', q.performanceWarrantyYears],
    ['inverter', q.inverterWarrantyYears], ['workmanship', q.workmanshipWarrantyYears],
  ]
  const missing = warrantyItems.filter(([, value]) => quoteNumber(value) === null).map(([label]) => t(label))
  if (missing.length) {
    findings.push({
      category: 'Information Missing', title: 'Warranty terms',
      explanation: 'Some warranty periods were not entered.', evidence: t('Unspecified warranties: {items}.', { items: missing.join(', ') }),
      why: 'Different warranties cover different failures and may be handled by different parties.',
      question: t('What are the warranty periods, coverage and claim process for {items}?', { items: missing.join(', ') }),
    })
  }
  if (q.maintenanceIncluded === 'unknown' || (q.maintenanceIncluded === 'no' && quoteNumber(q.annualMaintenanceRm) === null)) {
    findings.push({
      category: q.maintenanceIncluded === 'unknown' ? 'Information Missing' : 'Needs Clarification', title: 'Maintenance arrangements',
      explanation: q.maintenanceIncluded === 'unknown' ? 'Maintenance coverage has not been specified.' : 'Maintenance is excluded and its annual cost was not entered.',
      evidence: t('Maintenance included: {status}. Annual cost: {amount}.', { status: t(q.maintenanceIncluded), amount: quoteNumber(q.annualMaintenanceRm) === null ? t('not provided') : formatMoney(quoteNumber(q.annualMaintenanceRm)) }),
      why: 'Ongoing service or replacements may require a separate budget.',
      question: 'Who pays for servicing and future inverter replacement, and what costs should I budget for?',
    })
  }
  if (q.taxesIncluded !== 'yes') {
    findings.push({
      category: 'Needs Clarification', title: 'Taxes and additional charges',
      explanation: q.taxesIncluded === 'no' ? 'Taxes or additional installation charges are outside the stated price.' : 'Coverage of taxes and additional installation charges is unclear.',
      evidence: t('Taxes and additional charges included: {status}.', { status: t(q.taxesIncluded) }),
      why: 'The amount due at installation may differ from the stated price.',
      question: 'Which taxes or additional installation charges are payable, and what is the final all-in price?',
    })
  }
  if (quoteNumber(q.annualGenerationKwh) === null) {
    findings.push({
      category: 'Information Missing', title: 'Annual solar generation',
      explanation: 'An annual generation estimate was not provided.', evidence: 'Claimed annual generation: not provided.',
      why: 'The yearly kWh estimate helps explain how the installer arrived at a savings claim.',
      question: 'How much electricity in kWh do you expect this system to generate each year, and under which assumptions?',
    })
  }
  return findings
}

type DisplayUnit = 'RM' | 'years' | 'kWh'

function displayValue(value: number, unit: DisplayUnit, t: Translate) {
  return unit === 'RM' ? formatMoney(value) : formatNumber(value) + ' ' + t(unit === 'years' && value === 1 ? 'year' : unit)
}

function compareClaims(q: QuoteValues, context: QuoteEstimate, t: Translate): Comparison[] {
  const analysis = 'analysis' in context ? context.analysis : null
  const demo = context.status === 'demo' || analysis?.source === 'demo'
  const inputs: { label: string; raw: string; unit: DisplayUnit; benchmark: number | null; unavailable?: string }[] = [
    { label: 'Monthly electricity savings', raw: q.monthlySavingsRm, unit: 'RM', benchmark: analysis?.monthlySavingsRm ?? null },
    { label: 'Annual electricity savings', raw: q.annualSavingsRm, unit: 'RM', benchmark: analysis?.annualSavingsRm ?? null },
    { label: 'Simple payback period', raw: q.paybackYears, unit: 'years', benchmark: analysis?.payback.status === 'reached' ? analysis.payback.years : null,
      unavailable: analysis?.payback.status === 'not-reached' ? formatPayback(analysis.payback) : undefined },
    { label: 'Annual solar generation', raw: q.annualGenerationKwh, unit: 'kWh', benchmark: analysis?.energy.generationKwh ?? null },
  ]
  return inputs.map(({ label, raw, unit, benchmark, unavailable }) => {
    const claim = quoteNumber(raw)
    const usable = benchmark !== null && Number.isFinite(benchmark)
    const row: Comparison = {
      label, claim: claim === null ? 'Not provided' : displayValue(claim, unit, t),
      estimate: usable ? displayValue(benchmark, unit, t) : unavailable ?? 'Unavailable',
      absoluteDifference: '—', percentageDifference: '—', warrantsClarification: false, explanation: 'No installer claim was provided.',
    }
    if (claim === null) return row
    if (!usable) {
      row.explanation = context.status === 'outdated' ? 'The earlier calculation does not match this quotation.'
        : unavailable ? 'The model does not recover the investment within its projection period, so a numerical difference cannot be calculated.'
          : 'Independent estimate is not available yet.'
      return row
    }
    const difference = claim - benchmark
    row.warrantsClarification = !demo && !withinRounding(claim, benchmark, halfUnit(raw))
    row.absoluteDifference = displayValue(Math.abs(difference), unit, t)
    row.percentageDifference = benchmark > 0 ? formatNumber(Math.abs(difference) / benchmark * 100) + '%' : 'Not applicable'
    const baseline = demo ? 'illustrative example' : 'current estimate'
    row.explanation = difference === 0 ? 'The claim matches the ' + baseline + '.'
      : 'The claim is ' + (difference > 0 ? 'higher' : 'lower') + ' than the ' + baseline + '.'
    return row
  })
}

export function reviewQuote(values: QuoteValues, monthlyBillRm: number | null, estimate: QuoteEstimate, t: Translate = translator('en')) {
  const costs = getCosts(values)
  const capacity = quoteNumber(values.systemKwp)
  const pricePerKwp = costs.total !== null && capacity !== null && capacity > 0 ? costs.total / capacity : null
  const findings = [...checkFinance(values, monthlyBillRm, costs, t), ...checkSpecifications(values, t), ...checkTerms(values, t)]
  const comparisons = compareClaims(values, estimate, t)
  const real = estimate.status === 'engine' && estimate.analysis.source === 'engine'
  if (!real || comparisons.some(row => row.claim !== 'Not provided' && row.estimate === 'Unavailable')) {
    const stale = estimate.status === 'outdated'
    findings.push({
      category: 'Independent Estimate Pending', title: stale ? 'Previous calculation is outdated' : 'Independent financial comparison',
      explanation: stale ? 'The previous calculation used different inputs.' : 'An independent estimate is unavailable for some or all of these claims.',
      evidence: real ? 'Some estimate fields were unavailable.' : 'No matching real estimate is available for this review.',
      why: 'Checking the quotation’s arithmetic alone cannot predict household savings.',
      question: stale ? 'Recalculate with the current quotation and household details.' : 'Review the household inputs and compare with a matching engine result when available.',
    })
  }
  const differences = comparisons.filter(row => row.warrantsClarification)
  if (real && differences.length) {
    findings.push({
      category: 'Needs Clarification', title: 'Assumptions behind the installer’s estimates',
      explanation: 'Some claims differ from the matching calculation beyond the precision of the figures entered.',
      evidence: differences.map(row => t('{label}: installer {claim}, estimate {estimate}.', { label: t(row.label), claim: row.claim, estimate: row.estimate })).join(' '),
      why: 'Different usage assumptions, equipment or costs can explain these figures.',
      question: t('Which assumptions did you use for {claims}, and how do they compare with the calculator assumptions?', { claims: differences.map(row => t(row.label).toLowerCase()).join(', ') }),
    })
  }
  // Editing a claim updates the side-by-side comparison immediately. Only show the
  // engine's claim-specific finding when it evaluated that exact value.
  const modelChecks = estimate.status === 'engine' && estimate.analysis.source === 'engine'
    ? (estimate.analysis.flags ?? []).filter(flag => {
      const claims = estimate.analysis.assessedClaims
      switch (flag.id) {
        case 'system_larger_than_optimal':
        case 'exceeds_phase_limit':
          return true
        case 'yield_above_sanity_range':
          return claims?.annualYieldKwh === quoteNumber(values.annualGenerationKwh)
        case 'savings_assume_full_offset':
          return claims?.exportValueAssumedRmPerKwh === undefined && claims?.monthlySavingsRm === quoteNumber(values.monthlySavingsRm)
        case 'payback_shorter_than_optimistic':
          return claims?.paybackYears === quoteNumber(values.paybackYears)
        case 'rebate_counted_wrongly':
          // The quotation form does not capture a separate rebate amount or deduction.
          return false
      }
    }) : []
  // Keep rule identifiers and categories stable across display languages.
  const localizedFindings = findings.map(item => ({ ...item, title: t(item.title), explanation: t(item.explanation),
    evidence: t(item.evidence), why: t(item.why), question: t(item.question) }))
  const localizedComparisons = comparisons.map(row => ({ ...row, label: t(row.label), claim: t(row.claim), estimate: t(row.estimate),
    percentageDifference: t(row.percentageDifference), explanation: t(row.explanation) }))
  const followups = localizedFindings.filter(item => item.category !== 'Consistent' && item.category !== 'Independent Estimate Pending')
  const questions = [...new Set([...followups.map(item => item.question), ...modelChecks.map(flag => localizeQuoteModelText(flag.questionForInstaller, t))])]
  return { modelChecks, pricePerKwp: Number.isFinite(pricePerKwp) ? pricePerKwp : null, findings: localizedFindings, questions, costs, comparisons: localizedComparisons }
}

export type QuoteReview = ReturnType<typeof reviewQuote>
