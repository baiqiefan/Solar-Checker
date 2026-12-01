/**
 * Solar ATAP (in force since 1 Jan 2026, replaces NEM) — netting rules and scheme limits.
 * ALL UNVERIFIED: values are null until checked against the official guidelines.
 *
 * Official sources only (never blogs — they quote the export credit as both ~RM0.22 and
 * ~RM0.37/kWh):
 *   SEDA  — seda.gov.my → Solar ATAP programme guidelines (PDF) and FAQ
 *   ST    — st.gov.my (Suruhanjaya Tenaga) → Solar ATAP announcement
 *   TNB   — tnb.com.my → Solar ATAP / net billing page; sample ATAP bill
 */
import type { Constant } from '../constant'

const SEDA = 'SEDA Solar ATAP guidelines (seda.gov.my)'
const SEDA_ST = 'SEDA Solar ATAP guidelines (seda.gov.my); Suruhanjaya Tenaga (st.gov.my)'
const TNB = 'TNB Solar ATAP page (tnb.com.my) / sample ATAP bill'

export const atap = {
  exportCreditBasis: {
    label: 'What exported kWh are credited at',
    value: null,
    unit: 'description',
    source: SEDA_ST,
    effectiveFrom: null,
    verified: false,
    todo: 'Exact basis: e.g. the energy-charge component only? System Marginal Price? Fixed rate? Same for every tier?',
  } as Constant<string>,
  exportCreditRate: {
    label: 'Export credit rate',
    value: null,
    unit: 'sen/kWh',
    source: SEDA_ST,
    effectiveFrom: null,
    verified: false,
    todo: 'The number (or how to compute it from the tariff). Blogs disagree (~22 vs ~37 sen) — must come from SEDA/ST/TNB.',
  } as Constant<number>,
  creditOffsets: {
    label: 'Which bill components export credits can reduce',
    value: null,
    unit: 'list of components',
    source: `${SEDA}; ${TNB}`,
    effectiveFrom: null,
    verified: false,
    todo: 'Energy charge only? Or also capacity / network / retail / AFA? Can credits reduce the bill below the fixed charges?',
  } as Constant<string[]>,
  chargesOnGrossImport: {
    label: 'Charges computed on gross import (not net)',
    value: null,
    unit: 'list of components',
    source: `${SEDA}; ${TNB}`,
    effectiveFrom: null,
    verified: false,
    todo: 'Are capacity, network, AFA, EEI, KWTBB and SST computed on gross imported kWh or on net kWh? Which tier does the import fall into?',
  } as Constant<string[]>,
  nettingPeriod: {
    label: 'Netting period',
    value: null,
    unit: "'monthly' | other",
    source: SEDA,
    effectiveFrom: null,
    verified: false,
    todo: 'Confirm export and import are netted per billing month.',
  } as Constant<string>,
  creditCarryForward: {
    label: 'Unused credits carry forward to next month',
    value: null,
    unit: 'boolean',
    source: SEDA,
    effectiveFrom: null,
    verified: false,
    todo: 'If a month’s credit exceeds the bill, does the excess carry forward?',
  } as Constant<boolean>,
  creditForfeiture: {
    label: 'When unused credits are forfeited',
    value: null,
    unit: 'description',
    source: SEDA,
    effectiveFrom: null,
    verified: false,
    todo: 'End of month / end of a 12-month cycle / end of contract? Any cap?',
  } as Constant<string>,
  contractYears: {
    label: 'ATAP contract length',
    value: null,
    unit: 'years',
    source: SEDA,
    effectiveFrom: null,
    verified: false,
    todo: 'Length, and what happens to exports after it ends (affects 25-year NPV).',
  } as Constant<number>,
  maxCapacitySinglePhase: {
    label: 'Max residential system size, single-phase',
    value: null,
    unit: 'kW (state AC or DC)',
    source: SEDA,
    effectiveFrom: null,
    verified: false,
    todo: 'Limit, and whether it is kWac (inverter) or kWp (panels). The size sweep stops here.',
  } as Constant<number>,
  maxCapacityThreePhase: {
    label: 'Max residential system size, three-phase',
    value: null,
    unit: 'kW (state AC or DC)',
    source: SEDA,
    effectiveFrom: null,
    verified: false,
    todo: 'Limit, and AC vs DC.',
  } as Constant<number>,
  capacityLimitRule: {
    label: 'Other capacity rule',
    value: null,
    unit: 'description',
    source: SEDA,
    effectiveFrom: null,
    verified: false,
    todo: 'Any limit tied to the house (e.g. % of maximum demand / connected load / past consumption)?',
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
    value: null,
    unit: 'RM',
    source: `${SEDA}; ${TNB}`,
    effectiveFrom: null,
    verified: false,
    todo: 'Any fees (SEDA processing, TNB meter change) and whether installers usually include them.',
  } as Constant<number>,
  rebateProgramme: {
    label: 'Residential solar rebate (e.g. SuRIA Home) — name and eligibility',
    value: null,
    unit: 'description',
    source: 'SEDA (seda.gov.my) / official programme page',
    effectiveFrom: null,
    verified: false,
    todo: 'Does a rebate exist for households in 2026? Name, who qualifies, can it combine with ATAP?',
  } as Constant<string>,
  rebateRate: {
    label: 'Rebate rate',
    value: null,
    unit: 'RM per kWac (or per kWp — state which)',
    source: 'SEDA (seda.gov.my) / official programme page',
    effectiveFrom: null,
    verified: false,
    todo: 'Rate and its basis (per kWac of inverter vs per kWp of panels).',
  } as Constant<number>,
  rebateCap: {
    label: 'Rebate cap per household',
    value: null,
    unit: 'RM',
    source: 'SEDA (seda.gov.my) / official programme page',
    effectiveFrom: null,
    verified: false,
    todo: 'Maximum rebate; paid to the homeowner or deducted by the installer?',
  } as Constant<number>,
  maxAllowableExportCredit: {
    label: 'Cap on credited exports (Maximum Allowable Quantity)',
    value: null,
    unit: 'description (e.g. kWh per month, or tied to imported kWh)',
    source: 'Suruhanjaya Tenaga Solar ATAP guidelines, settlement section (st.gov.my); SEDA ATAP contract',
    effectiveFrom: null,
    verified: false,
    todo: 'Reported to exist: a maximum quantity of exported kWh that earns credit each month. Confirm, and how it is computed (e.g. limited by that month’s import?). Exports above it earn nothing.',
  } as Constant<string>,
}

export type AtapConstants = typeof atap
