/**
 * TNB domestic tariff (Tariff A / domestic, Peninsular Malaysia) — every number the bill
 * calculator needs. ALL UNVERIFIED: values are null until checked on an official source and
 * reproduced against our user's real bills (tests/engine/tariff.bill-repro.test.ts).
 *
 * Official sources only (never blogs):
 *   TNB   — tnb.com.my → Residential → Pricing & Tariffs (tariff schedule / tariff book PDF)
 *   ST    — st.gov.my (Suruhanjaya Tenaga) → electricity tariff announcements
 *   AFA   — TNB / ST monthly Automatic Fuel Adjustment announcements
 *   Our user's real TNB bills — every line item is printed on the bill.
 *
 * NOTE: Sabah (SESB) has a different tariff entirely. If our user is in Sabah/Sarawak, stop
 * and tell the team.
 */
import type { Constant } from '../constant'

const TNB = 'TNB tariff page (tnb.com.my → Residential → Pricing & Tariffs) + our user’s bill'
const ST = 'Suruhanjaya Tenaga (st.gov.my) tariff announcement'

export interface EeiTier {
  /** Upper bound of monthly kWh for this tier (inclusive). */
  upToKwh: number
  /** Rebate, sen/kWh. */
  rebateSenPerKwh: number
}

export const tariff = {
  energyChargeTier1: {
    label: 'Energy charge, lower block',
    value: null,
    unit: 'sen/kWh',
    source: TNB,
    effectiveFrom: null,
    verified: false,
    todo: 'Rate for consumption up to the block threshold.',
  } as Constant<number>,
  energyChargeThreshold: {
    label: 'Energy charge block threshold',
    value: null,
    unit: 'kWh/month',
    source: TNB,
    effectiveFrom: null,
    verified: false,
    todo: 'Monthly kWh where the higher energy rate starts.',
  } as Constant<number>,
  energyChargeTier2: {
    label: 'Energy charge, upper block',
    value: null,
    unit: 'sen/kWh',
    source: TNB,
    effectiveFrom: null,
    verified: false,
    todo: 'Rate above the threshold.',
  } as Constant<number>,
  energyChargeBlockMode: {
    label: 'How the upper energy rate applies',
    value: null,
    unit: "'excess-only' | 'whole-consumption'",
    source: TNB,
    effectiveFrom: null,
    verified: false,
    todo: 'Does the higher rate apply only to kWh above the threshold, or to ALL kWh once the threshold is passed? Check against a bill above the threshold if possible.',
  } as Constant<'excess-only' | 'whole-consumption'>,
  capacityCharge: {
    label: 'Capacity charge',
    value: null,
    unit: 'sen/kWh',
    source: TNB,
    effectiveFrom: null,
    verified: false,
    todo: 'Rate per kWh (confirm it is per kWh for domestic, not per kW).',
  } as Constant<number>,
  networkCharge: {
    label: 'Network charge',
    value: null,
    unit: 'sen/kWh',
    source: TNB,
    effectiveFrom: null,
    verified: false,
    todo: 'Rate per kWh.',
  } as Constant<number>,
  retailCharge: {
    label: 'Retail charge',
    value: null,
    unit: 'RM/month',
    source: TNB,
    effectiveFrom: null,
    verified: false,
    todo: 'Fixed monthly amount.',
  } as Constant<number>,
  retailChargeWaiverMaxKwh: {
    label: 'Retail charge waived at or below',
    value: null,
    unit: 'kWh/month',
    source: TNB,
    effectiveFrom: null,
    verified: false,
    todo: 'Usage at or below which the retail charge is waived; check "at or below" vs "below".',
  } as Constant<number>,
  eeiTiers: {
    label: 'Energy Efficiency Incentive (rebate) tiers',
    value: null,
    unit: 'EeiTier[] (upToKwh, sen/kWh)',
    source: TNB,
    effectiveFrom: null,
    verified: false,
    todo: 'Full tier table, the maximum kWh that still qualifies, and whether the rebate is per kWh of all usage.',
  } as Constant<EeiTier[]>,
  afaByMonth: {
    label: 'Automatic Fuel Adjustment (AFA) by month',
    value: null,
    unit: "Record<'YYYY-MM', sen/kWh> (+ = surcharge, − = rebate)",
    source: 'TNB / ST monthly AFA announcements + our user’s bills',
    effectiveFrom: null,
    verified: false,
    todo: 'AFA rate for each month we model (at least the 12 bill months). Changes monthly.',
  } as Constant<Record<string, number>>,
  afaExemptMaxKwh: {
    label: 'AFA does not apply at or below',
    value: null,
    unit: 'kWh/month',
    source: `${TNB}; ${ST}`,
    effectiveFrom: null,
    verified: false,
    todo: 'Whether small domestic users are exempt from AFA, and the threshold if so.',
  } as Constant<number>,
  kwtbbPct: {
    label: 'KWTBB (Renewable Energy Fund) levy',
    value: null,
    unit: '% of bill',
    source: `${TNB}; SEDA (seda.gov.my)`,
    effectiveFrom: null,
    verified: false,
    todo: 'Percentage, which bill components it is charged on, and the kWh exemption threshold for domestic users.',
  } as Constant<number>,
  kwtbbExemptMaxKwh: {
    label: 'KWTBB not charged at or below',
    value: null,
    unit: 'kWh/month',
    source: TNB,
    effectiveFrom: null,
    verified: false,
    todo: 'Domestic exemption threshold.',
  } as Constant<number>,
  sstPct: {
    label: 'Service tax (SST) on electricity',
    value: null,
    unit: '%',
    source: 'Royal Malaysian Customs (mysst.customs.gov.my) + our user’s bill',
    effectiveFrom: null,
    verified: false,
    todo: 'Rate.',
  } as Constant<number>,
  sstExemptKwh: {
    label: 'SST-free domestic usage',
    value: null,
    unit: 'kWh/month',
    source: 'Royal Malaysian Customs (mysst.customs.gov.my) + our user’s bill',
    effectiveFrom: null,
    verified: false,
    todo: 'First N kWh exempt? Is SST charged only on the portion of the bill above N kWh, and on which components? Check exactly how the bill prorates it.',
  } as Constant<number>,
  minimumMonthlyCharge: {
    label: 'Minimum monthly charge',
    value: null,
    unit: 'RM/month',
    source: TNB,
    effectiveFrom: null,
    verified: false,
    todo: 'Whether a minimum charge exists for domestic accounts.',
  } as Constant<number>,
  billRounding: {
    label: 'Bill rounding rule',
    value: null,
    unit: "e.g. 'nearest-0.05'",
    source: 'Our user’s bills',
    effectiveFrom: null,
    verified: false,
    todo: 'Is the total rounded (e.g. to the nearest 5 sen)? Each line item?',
  } as Constant<string>,
}

export type TariffConstants = typeof tariff
