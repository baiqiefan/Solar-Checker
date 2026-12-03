/**
 * Solar ATAP bill for one billing period (ST guidelines s.13-14; matches TNB's sample bill).
 * All charges are worked out on the kWh bought from the grid. Then each credited exported kWh
 * earns the energy charge, minus the efficiency rebate (EEI), which is taken back.
 * Export above the limit, and any leftover credit, is lost.
 */
import { req } from '../constant.js'
import { billingDays, calculateBill, eeiRateSen, lineSen, payable, type Bill } from '../tariff/bill.js'
import { tariff } from '../tariff/constants.js'
import { atap } from './constants.js'

export interface AtapBillInput {
  importKwh: number
  exportKwh: number
  /** Inverter rating, kW AC: it sets the export credit limit. */
  inverterKwac: number
  /** First and last day, inclusive, 'YYYY-MM-DD'. */
  from: string
  to: string
  sstPct?: number
}

export interface AtapBill {
  /** The bill on imported kWh, before any export credit. */
  gross: Bill
  /** Most exported kWh that can earn credit this period (MAQ). */
  maxCreditKwh: number
  creditedKwh: number
  /** Exported kWh that earn nothing. */
  forfeitedKwh: number
  /** null when the official rule for this usage is not confirmed yet. */
  creditRm: number | null
  /** EEI taken back on credited kWh (a charge, so positive). */
  eeiTakenBackRm: number | null
  totalRm: number | null
  /** The total rounded to 5 sen. */
  payableRm: number | null
}

export function calculateAtapBill(input: AtapBillInput): AtapBill {
  const { importKwh, exportKwh, inverterKwac, from, to, sstPct } = input
  for (const [name, v] of Object.entries({ importKwh, exportKwh, inverterKwac })) {
    if (!Number.isFinite(v) || v < 0) throw new Error(`${name} must be a number >= 0`)
  }
  // Solar homes: the temporary 800 kWh limit is not confirmed, so the normal 600 is used.
  const temporaryRules = atap.temporaryThresholdApplies.value ?? false
  const gross = calculateBill({ kwh: importKwh, from, to, sstPct, temporaryRules })

  const maxCreditKwh = inverterKwac * req(atap.maqSunHoursPerDay, 'atap.maqSunHoursPerDay') * billingDays(from, to)
  const creditedKwh = Math.min(exportKwh, importKwh, maxCreditKwh)
  const base = { gross, maxCreditKwh, creditedKwh, forfeitedKwh: exportKwh - creditedKwh }

  const above = importKwh > req(tariff.energyChargeThreshold, 'tariff.energyChargeThreshold')
  const rate = above ? atap.exportCreditRateAbove1500.value : req(atap.exportCreditRate, 'atap.exportCreditRate')
  if (creditedKwh === 0) return { ...base, creditRm: 0, eeiTakenBackRm: 0, totalRm: gross.totalRm, payableRm: gross.payableRm }
  if (rate === null) return { ...base, creditRm: null, eeiTakenBackRm: null, totalRm: null, payableRm: null }

  const credit = lineSen(creditedKwh, rate)
  const takenBack = lineSen(creditedKwh, eeiRateSen(importKwh))
  const total = Math.max(0, Math.round(gross.totalRm * 100) - credit + takenBack)
  return {
    ...base,
    creditRm: credit / 100,
    eeiTakenBackRm: takenBack / 100,
    totalRm: total / 100,
    payableRm: payable(total / 100),
  }
}
