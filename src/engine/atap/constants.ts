/**
 * Solar ATAP (in force since 1 Jan 2026, replaces NEM): netting rules and scheme limits.
 * Confirmed 3 Dec 2026 against official documents, except the entries still marked unverified.
 */
import type { Constant } from '../constant'

const SEDA = 'SEDA Solar ATAP guidelines (seda.gov.my)'
const SEDA_ST = 'SEDA Solar ATAP guidelines (seda.gov.my); Suruhanjaya Tenaga (st.gov.my)'
const ST_GUIDE =
  'ST Solar ATAP guidelines GP/ST/No. 60/2025: https://www.st.gov.my/sites/default/files/2026-03/GUIDELINES-FOR-SOLAR-ACCELERATED_0.pdf'
const ST_CONTRACT =
  'SEDA Solar ATAP contract: https://www.seda.gov.my/reportal/wp-content/uploads/2026/04/Solar-ATAP-Contract_Complete-v1.1.pdf'
const TNB_SAMPLE =
  'TNB sample Solar ATAP bill: https://www.mytnb.com.my/renewable-energy/solar-accelerated-transition-action-programme'
const GUIDE_SAMPLE = `${ST_GUIDE} (s.13); ${TNB_SAMPLE}`
const SEDA_FEES = 'SEDA Solar ATAP page: https://www.seda.gov.my/reportal/'
const SURIA =
  'SEDA SuRIA Home page: https://www.seda.gov.my/government-introduced-sustainable-rebate-incentive-assistance-suria-home/'
const TNB = 'TNB Solar ATAP page (tnb.com.my) / sample ATAP bill'

export const atap = {
  exportCreditBasis: {
    label: 'What exported kWh are credited at',
    value: 'energy charge per kWh',
    unit: 'description',
    source: ST_GUIDE,
    effectiveFrom: '2026-01-01',
    verified: true,
  } as Constant<string>,
  exportCreditRate: {
    label: 'Export credit rate, when monthly import is up to 1,500 kWh',
    value: 27.03,
    unit: 'sen/kWh',
    source: TNB_SAMPLE,
    effectiveFrom: '2026-01-01',
    verified: true,
  } as Constant<number>,
  creditExcludes: {
    label: 'Charges that export credit can never reduce',
    value: ['AFA'],
    unit: 'list of components',
    source: ST_GUIDE,
    effectiveFrom: '2026-01-01',
    verified: true,
  } as Constant<string[]>,
  incentiveClawback: {
    label: 'The efficiency rebate (EEI) is taken back on each credited exported kWh',
    value: true,
    unit: 'boolean',
    source: GUIDE_SAMPLE,
    effectiveFrom: '2026-01-01',
    verified: true,
  } as Constant<boolean>,
  maqSunHoursPerDay: {
    label: 'Sun hours per day used in the export credit limit',
    value: 5,
    unit: 'hours/day',
    source: ST_GUIDE,
    effectiveFrom: '2026-01-01',
    verified: true,
  } as Constant<number>,
  exportCreditRateAbove1500: {
    label: 'Export credit rate, when monthly import is above 1,500 kWh',
    value: null,
    unit: 'sen/kWh',
    source: ST_GUIDE,
    effectiveFrom: null,
    verified: false,
    todo: 'Probably 37.03 (the higher energy charge) but only an older scheme shows it. Find an official ATAP example.',
  } as Constant<number>,
  temporaryThresholdApplies: {
    label: 'Whether the temporary 800 kWh limit (Sep-Dec 2026) covers Solar ATAP homes',
    value: null,
    unit: 'boolean',
    source: TNB,
    effectiveFrom: null,
    verified: false,
    todo: 'TNB’s calculator notes suggest not, but its solar table uses 800. Until known, solar bills use 600.',
  } as Constant<boolean>,
  chargesOnGrossImport: {
    label: 'Charges computed on gross import (not net)',
    value: ['energy', 'AFA', 'capacity', 'network', 'retail', 'EEI', 'KWTBB', 'SST'],
    unit: 'list of components',
    source: GUIDE_SAMPLE,
    effectiveFrom: '2026-01-01',
    verified: true,
  } as Constant<string[]>,
  nettingPeriod: {
    label: 'Netting period',
    value: 'monthly',
    unit: "'monthly' | other",
    source: ST_GUIDE,
    effectiveFrom: '2026-01-01',
    verified: true,
  } as Constant<string>,
  creditCarryForward: {
    label: 'Unused credits carry forward to next month',
    value: false,
    unit: 'boolean',
    source: ST_GUIDE,
    effectiveFrom: '2026-01-01',
    verified: true,
  } as Constant<boolean>,
  creditForfeiture: {
    label: 'When unused credits are forfeited',
    value: 'end of each billing period',
    unit: 'description',
    source: ST_CONTRACT,
    effectiveFrom: '2026-01-01',
    verified: true,
  } as Constant<string>,
  contractYears: {
    label: 'ATAP contract length (afterwards exports earn no credit)',
    value: 10,
    unit: 'years',
    source: ST_CONTRACT,
    effectiveFrom: '2026-01-01',
    verified: true,
  } as Constant<number>,
  maxCapacitySinglePhase: {
    label: 'Max residential system size, single-phase',
    value: 5,
    unit: 'kWac',
    source: ST_GUIDE,
    effectiveFrom: '2026-01-01',
    verified: true,
  } as Constant<number>,
  maxCapacityThreePhase: {
    label: 'Max residential system size, three-phase',
    value: 15,
    unit: 'kWac',
    source: ST_GUIDE,
    effectiveFrom: '2026-01-01',
    verified: true,
  } as Constant<number>,
  capacityLimitRule: {
    label: 'Other capacity rule',
    value: 'Above the phase limit needs a connection check (CCC), RM1,000',
    unit: 'description',
    source: SEDA_FEES,
    effectiveFrom: '2026-01-01',
    verified: true,
  } as Constant<string>,
  eligibility: {
    label: 'Who can apply',
    value: null,
    unit: 'description',
    source: SEDA,
    effectiveFrom: null,
    verified: false,
    todo: 'Tariff categories eligible, owner vs tenant, TNB area only (Peninsular)?',
  } as Constant<string>,
  programmeQuotaOrEndDate: {
    label: 'Programme quota / closing date',
    value: null,
    unit: 'MW and/or date',
    source: SEDA_ST,
    effectiveFrom: null,
    verified: false,
    todo: 'Is there a residential quota or deadline that could make the quote time-sensitive?',
  } as Constant<string>,
  applicationFees: {
    label: 'Application / processing / meter fees paid by the homeowner',
    value: 7.5,
    unit: 'RM per kW',
    source: ST_GUIDE,
    effectiveFrom: '2026-01-01',
    verified: true,
  } as Constant<number>,
  rebateProgramme: {
    label: 'Residential solar rebate',
    value: 'SuRIA Home',
    unit: 'description',
    source: SURIA,
    effectiveFrom: '2026-06-01',
    verified: true,
  } as Constant<string>,
  rebateRate: {
    label: 'Rebate rate',
    value: 600,
    unit: 'RM per kWac',
    source: SURIA,
    effectiveFrom: '2026-06-01',
    verified: true,
  } as Constant<number>,
  rebateCap: {
    label: 'Rebate cap per household',
    value: 3000,
    unit: 'RM',
    source: SURIA,
    effectiveFrom: '2026-06-01',
    verified: true,
  } as Constant<number>,
  rebateDeadline: {
    label: 'Last day the system can be commissioned and still get the rebate (or until funds run out)',
    value: '2026-12-31',
    unit: 'ISO date',
    source: SURIA,
    effectiveFrom: '2026-06-01',
    verified: true,
  } as Constant<string>,
  maxAllowableExportCredit: {
    label: 'Cap on credited exports (Maximum Allowable Quantity)',
    value: 'lowest of: exported kWh, imported kWh, kWac x 5 x days in the bill',
    unit: 'description',
    source: ST_GUIDE,
    effectiveFrom: '2026-01-01',
    verified: true,
  } as Constant<string>,
}

export type AtapConstants = typeof atap
