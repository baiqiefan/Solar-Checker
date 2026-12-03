/**
 * TNB domestic tariff (Domestic General, Peninsular Malaysia), from TNB's own bill calculator.
 * Confirmed 3 Dec 2026. `effectiveFrom` is the start of the current tariff structure.
 * AFA is announced month by month: add each new month from TNB, never a forecast.
 *
 * NOTE: Sabah (SESB) and Sarawak have different tariffs.
 */
import type { Constant } from '../constant'

const TNB = 'TNB tariff page: https://www.mytnb.com.my/tariff/index.html'
const TNB_RATES = 'TNB bill calculator rates: https://www.mytnb.com.my/tariff/js/rates.js (from https://www.mytnb.com.my/tariff/index.html)'
const TNB_FORMULA = 'TNB bill calculator formula: https://www.mytnb.com.my/tariff/js/calculator-newDomestic.js'

export interface EeiTier {
  /** Upper bound of monthly kWh for this tier (inclusive). */
  upToKwh: number
  /** Rebate, sen/kWh. */
  rebateSenPerKwh: number
}

export const tariff = {
  energyChargeTier1: {
    label: 'Energy charge, lower block',
    value: 27.03,
    unit: 'sen/kWh',
    source: TNB_RATES,
    effectiveFrom: '2025-07-01',
    verified: true,
  } as Constant<number>,
  energyChargeThreshold: {
    label: 'Energy charge block threshold',
    value: 1500,
    unit: 'kWh/month',
    source: TNB_RATES,
    effectiveFrom: '2025-07-01',
    verified: true,
  } as Constant<number>,
  energyChargeTier2: {
    label: 'Energy charge, upper block',
    value: 37.03,
    unit: 'sen/kWh',
    source: TNB_RATES,
    effectiveFrom: '2025-07-01',
    verified: true,
  } as Constant<number>,
  energyChargeBlockMode: {
    label: 'How the upper energy rate applies',
    value: 'whole-consumption',
    unit: "'excess-only' | 'whole-consumption'",
    source: TNB_FORMULA,
    effectiveFrom: '2025-07-01',
    verified: true,
  } as Constant<'excess-only' | 'whole-consumption'>,
  capacityCharge: {
    label: 'Capacity charge',
    value: 4.55,
    unit: 'sen/kWh',
    source: TNB_RATES,
    effectiveFrom: '2025-07-01',
    verified: true,
  } as Constant<number>,
  networkCharge: {
    label: 'Network charge',
    value: 12.85,
    unit: 'sen/kWh',
    source: TNB_RATES,
    effectiveFrom: '2025-07-01',
    verified: true,
  } as Constant<number>,
  retailCharge: {
    label: 'Retail charge',
    value: 10,
    unit: 'RM/month',
    source: TNB_RATES,
    effectiveFrom: '2025-07-01',
    verified: true,
  } as Constant<number>,
  retailChargeWaiverMaxKwh: {
    label: 'Retail charge waived at or below',
    value: 600,
    unit: 'kWh/month',
    source: TNB_RATES,
    effectiveFrom: '2025-07-01',
    verified: true,
  } as Constant<number>,
  eeiTiers: {
    label: 'Energy Efficiency Incentive (rebate) tiers',
    value: [
      { upToKwh: 200, rebateSenPerKwh: 25 },
      { upToKwh: 250, rebateSenPerKwh: 24.5 },
      { upToKwh: 300, rebateSenPerKwh: 22.5 },
      { upToKwh: 350, rebateSenPerKwh: 21 },
      { upToKwh: 400, rebateSenPerKwh: 17 },
      { upToKwh: 450, rebateSenPerKwh: 14.5 },
      { upToKwh: 500, rebateSenPerKwh: 12 },
      { upToKwh: 550, rebateSenPerKwh: 10.5 },
      { upToKwh: 600, rebateSenPerKwh: 9 },
      { upToKwh: 650, rebateSenPerKwh: 7.5 },
      { upToKwh: 700, rebateSenPerKwh: 5.5 },
      { upToKwh: 750, rebateSenPerKwh: 4.5 },
      { upToKwh: 800, rebateSenPerKwh: 4 },
      { upToKwh: 850, rebateSenPerKwh: 2.5 },
      { upToKwh: 900, rebateSenPerKwh: 1 },
      { upToKwh: 1000, rebateSenPerKwh: 0.5 },
    ],
    unit: 'EeiTier[] (upToKwh, sen/kWh)',
    source: TNB_RATES,
    effectiveFrom: '2025-07-01',
    verified: true,
  } as Constant<EeiTier[]>,
  afaByMonth: {
    label: 'Automatic Fuel Adjustment (AFA) by month',
    value: {
      '2025-07': 0,
      '2025-08': -1.45,
      '2025-09': -1.1,
      '2025-10': -6.5,
      '2025-11': -8.91,
      '2025-12': -6.42,
      '2026-01': -4.99,
      '2026-02': -2.77,
      '2026-03': -2.15,
      '2026-04': -0.47,
      '2026-05': 1.38,
      '2026-06': 2.59,
      '2026-07': 3.59,
      '2026-08': 3.8,
      '2026-09': 3.67,
      '2026-10': 3.61,
      '2026-11': 3.6,
      '2026-12': 3.79,
    },
    unit: "Record<'YYYY-MM', sen/kWh> (+ = surcharge, − = rebate)",
    source: TNB_RATES,
    effectiveFrom: '2025-07-01',
    verified: true,
  } as Constant<Record<string, number>>,
  afaExemptMaxKwh: {
    label: 'AFA does not apply at or below',
    value: 600,
    unit: 'kWh/month',
    source: TNB_RATES,
    effectiveFrom: '2025-07-01',
    verified: true,
  } as Constant<number>,
  kwtbbPct: {
    label: 'KWTBB (Renewable Energy Fund) levy',
    value: 1.6,
    unit: '% of energy + capacity + network + EEI',
    source: TNB_FORMULA,
    effectiveFrom: '2025-07-01',
    verified: true,
  } as Constant<number>,
  kwtbbExemptMaxKwh: {
    label: 'KWTBB not charged at or below',
    value: 300,
    unit: 'kWh/month',
    source: TNB_RATES,
    effectiveFrom: '2025-07-01',
    verified: true,
  } as Constant<number>,
  sstPct: {
    label: 'Service tax (SST) on electricity',
    value: 8,
    unit: '%',
    source: TNB_RATES,
    effectiveFrom: '2025-07-01',
    verified: true,
  } as Constant<number>,
  sstExemptKwh: {
    label: 'SST-free domestic usage',
    value: 600,
    unit: 'kWh/month',
    source: TNB_RATES,
    effectiveFrom: '2025-07-01',
    verified: true,
  } as Constant<number>,
  temporaryThreshold: {
    label: 'Temporary higher limit for the retail, AFA and SST thresholds',
    value: { kwh: 800, from: '2026-09-01', to: '2026-12-31' },
    unit: 'kWh/month, replaces 600 between these dates',
    source: TNB_RATES,
    effectiveFrom: '2026-09-01',
    verified: true,
  } as Constant<{ kwh: number; from: string; to: string }>,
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
    label: 'Amount to pay is rounded to the nearest',
    value: 5,
    unit: 'sen',
    source: 'Rounding line ("Pelarasan Penggenapan") on real TNB bills for August to October 2026',
    // Earliest bill we have; TNB may have used it earlier.
    effectiveFrom: '2026-08-01',
    verified: true,
  } as Constant<number>,
}

export type TariffConstants = typeof tariff
