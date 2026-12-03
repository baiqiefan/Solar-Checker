/**
 * TNB domestic bill for one billing period. Follows TNB's own bill calculator:
 * every line is rounded to 1 sen, and a period that crosses a month end is split by month
 * (each month has its own AFA rate, and the tax-free limit can differ).
 * All sums are done in whole sen so floating-point errors cannot move a line by 1 sen.
 */
import { req } from '../constant.js'
import { tariff } from './constants.js'

export interface BillInput {
  /** kWh bought from the grid in the period. */
  kwh: number
  /** First and last day of the period, inclusive, 'YYYY-MM-DD'. 28 to 31 days. */
  from: string
  to: string
  /** Service tax %, if the supplier does not charge TNB's rate (e.g. a building's sub-meter). */
  sstPct?: number
  /** Apply the temporary 800 kWh limit (Sep-Dec 2026). Default true; false for long-term estimates. */
  temporaryRules?: boolean
}

/** All amounts in RM. */
export interface Bill {
  energyRm: number
  capacityRm: number
  networkRm: number
  retailRm: number
  /** Energy Efficiency Incentive, negative or 0. */
  eeiRm: number
  afaRm: number
  /** The part of the charges that service tax applies to. */
  taxableRm: number
  sstRm: number
  kwtbbRm: number
  /** Exact charges. Savings use this: rounding evens out over time. */
  totalRm: number
  /** What the customer pays: the total rounded to 5 sen. */
  payableRm: number
}

const DAY_MS = 86_400_000
export const MIN_BILL_DAYS = 28
export const MAX_BILL_DAYS = 31

/** 'YYYY-MM-DD' -> days since 1970; rejects dates that do not exist. */
function dayNumber(iso: string): number {
  const t = Date.parse(`${iso}T00:00:00Z`)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || Number.isNaN(t) || isoDay(t / DAY_MS) !== iso) {
    throw new Error(`not a date: ${iso}`)
  }
  return t / DAY_MS
}
const isoDay = (day: number) => new Date(day * DAY_MS).toISOString().slice(0, 10)

/** Days in the period, both ends included. */
export function billingDays(from: string, to: string): number {
  const days = dayNumber(to) - dayNumber(from) + 1
  if (days < MIN_BILL_DAYS || days > MAX_BILL_DAYS) {
    throw new Error(`a bill must cover ${MIN_BILL_DAYS}-${MAX_BILL_DAYS} days, got ${days}`)
  }
  return days
}

/** Round to a whole number, halves away from zero. */
const round = (x: number) => Math.sign(x) * Math.floor(Math.abs(x) + 0.5 + 1e-7)

/** kWh x sen/kWh -> whole sen. Rates have at most 2 decimals, so work in 1/100 sen. */
export const lineSen = (kwh: number, senPerKwh: number) => round((kwh * Math.round(senPerKwh * 100)) / 100)

const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0)

/** RM -> RM rounded to the nearest 5 sen. */
export function payable(totalRm: number): number {
  const step = req(tariff.billRounding, 'tariff.billRounding')
  return (round(Math.round(totalRm * 100) / step) * step) / 100
}

export function energyRateSen(kwh: number): number {
  return kwh > req(tariff.energyChargeThreshold, 'tariff.energyChargeThreshold')
    ? req(tariff.energyChargeTier2, 'tariff.energyChargeTier2')
    : req(tariff.energyChargeTier1, 'tariff.energyChargeTier1')
}

/** EEI rebate, sen/kWh (positive), chosen by the whole month's kWh. */
export function eeiRateSen(kwh: number): number {
  return req(tariff.eeiTiers, 'tariff.eeiTiers').find((t) => kwh <= t.upToKwh)?.rebateSenPerKwh ?? 0
}

interface Part {
  month: string
  days: number
  kwh: number
  taxFree: number
  taxed: number
  /** Whether the whole bill is above the limit that applies on these days. */
  chargeable: boolean
  limit: number
}

/** Split a billing period by calendar month. */
function splitByMonth({ kwh, from, to, temporaryRules = true }: BillInput, baseLimit: number): Part[] {
  const temp = req(tariff.temporaryThreshold, 'tariff.temporaryThreshold')
  const start = dayNumber(from)
  const end = dayNumber(to)
  const total = end - start + 1
  const parts: Part[] = []
  let used = 0
  for (let day = start; day <= end; ) {
    const month = isoDay(day).slice(0, 7)
    let last = day
    while (last < end && isoDay(last + 1).startsWith(month)) last++
    const days = last - day + 1
    const iso = isoDay(day)
    const limit = temporaryRules && iso >= temp.from && iso <= temp.to ? temp.kwh : baseLimit
    // Rounding the running total keeps the parts adding up to the bill's kWh.
    const upTo = last === end ? kwh : Math.round((kwh * (last - start + 1)) / total)
    const partKwh = upTo - used
    const allowance = Math.round((limit * (last - start + 1)) / total) - Math.round((limit * (day - start)) / total)
    const taxFree = Math.min(partKwh, allowance)
    parts.push({ month, days, kwh: partKwh, taxFree, taxed: partKwh - taxFree, chargeable: kwh > limit, limit })
    used = upTo
    day = last + 1
  }
  return parts
}

export function calculateBill(input: BillInput): Bill {
  const { kwh, from, to } = input
  if (!Number.isFinite(kwh) || kwh < 0) throw new Error('kwh must be a number >= 0')
  const totalDays = billingDays(from, to)
  const sstPct = input.sstPct ?? req(tariff.sstPct, 'tariff.sstPct')
  if (!Number.isFinite(sstPct) || sstPct < 0) throw new Error('sstPct must be a number >= 0')

  // TNB uses one limit for the retail charge, AFA and SST. Stop if that ever changes.
  const baseLimit = req(tariff.sstExemptKwh, 'tariff.sstExemptKwh')
  if (tariff.retailChargeWaiverMaxKwh.value !== baseLimit || tariff.afaExemptMaxKwh.value !== baseLimit) {
    throw new Error('the retail, AFA and SST limits differ: the bill formula must be updated')
  }

  const parts = splitByMonth(input, baseLimit)
  // One limit for the whole period: TNB works out each line once. Otherwise: once per month.
  const sameLimit = parts.every((p) => p.limit === parts[0].limit)
  const groups = sameLimit
    ? [{ kwh, taxFree: sum(parts.map((p) => p.taxFree)), taxed: sum(parts.map((p) => p.taxed)) }]
    : parts

  const line = (rate: number) => {
    const taxed = sum(groups.map((g) => lineSen(g.taxed, rate)))
    const total = sameLimit
      ? lineSen(groups[0].taxFree, rate) + taxed
      : sum(groups.map((g) => lineSen(g.kwh, rate)))
    return { taxed, total }
  }
  const energy = line(energyRateSen(kwh))
  const capacity = line(req(tariff.capacityCharge, 'tariff.capacityCharge'))
  const network = line(req(tariff.networkCharge, 'tariff.networkCharge'))

  const eeiRate = -eeiRateSen(kwh)
  const eeiTotal = sameLimit
    ? lineSen(kwh, eeiRate)
    : sum(groups.map((g) => lineSen(g.taxFree, eeiRate) + lineSen(g.taxed, eeiRate)))
  const taxedKwh = sum(groups.map((g) => g.taxed))
  const eeiTaxed = !sameLimit
    ? sum(groups.map((g) => lineSen(g.taxed, eeiRate)))
    : kwh > 0
      ? (eeiTotal * taxedKwh) / kwh
      : 0

  const afaRates = req(tariff.afaByMonth, 'tariff.afaByMonth')
  const afaParts = parts.map((p) => {
    if (!p.chargeable) return { taxed: 0, total: 0 }
    const rate = afaRates[p.month]
    if (rate === undefined) throw new Error(`no AFA rate for ${p.month}`)
    const taxed = lineSen(p.taxed, rate)
    // TNB prints the two halves separately when one limit applies, so their sum is the line.
    return { taxed, total: sameLimit ? lineSen(p.taxFree, rate) + taxed : lineSen(p.kwh, rate) }
  })
  const afaTaxed = sum(afaParts.map((a) => a.taxed))
  const afaTotal = sum(afaParts.map((a) => a.total))

  const chargeableDays = sum(parts.map((p) => (p.chargeable ? p.days : 0)))
  const retail = round((req(tariff.retailCharge, 'tariff.retailCharge') * 100 * chargeableDays) / totalDays)

  const taxable = round(energy.taxed + capacity.taxed + network.taxed + afaTaxed + retail + eeiTaxed)
  const sst = chargeableDays > 0 ? round((taxable * sstPct) / 100) : 0

  const levyBase = energy.total + capacity.total + network.total + eeiTotal
  const kwtbb =
    kwh > req(tariff.kwtbbExemptMaxKwh, 'tariff.kwtbbExemptMaxKwh')
      ? round((levyBase * req(tariff.kwtbbPct, 'tariff.kwtbbPct')) / 100)
      : 0

  const rm = (sen: number) => (sen === 0 ? 0 : sen / 100)
  const totalRm = rm(levyBase + afaTotal + retail + sst + kwtbb)
  return {
    energyRm: rm(energy.total),
    capacityRm: rm(capacity.total),
    networkRm: rm(network.total),
    retailRm: rm(retail),
    eeiRm: rm(eeiTotal),
    afaRm: rm(afaTotal),
    taxableRm: rm(taxable),
    sstRm: rm(sst),
    kwtbbRm: rm(kwtbb),
    totalRm,
    payableRm: payable(totalRm),
  }
}
