/**
 * Shared contract between the simulation engine (src/engine) and the UI.
 * Change only when both devs agree; a PR that changes this file says so in its title.
 *
 * Conventions used everywhere:
 * - Months are 1..12 (Jan..Dec). Arrays of 12 are in that order.
 * - Hourly arrays have exactly 8760 values (one non-leap year), index 0 = 1 Jan 00:00–01:00
 *   Malaysia time (MYT, UTC+8).
 * - Money is Malaysian ringgit (RM), energy is kWh, power is kW / kWp.
 * - `null` means "cannot be computed" (e.g. payback that never happens, or a value that
 *   depends on a tariff constant that is not verified yet). The UI must show it as such,
 *   never as 0.
 */

export type Phase = 'single' | 'three'

/** Household occupancy preset; drives the hourly load shape. */
export type OccupancyPreset =
  | 'out_weekdays' // everyone out on weekday daytime
  | 'home_all_day' // someone at home all day
  | 'work_from_home' // someone working from home on weekdays

/** Self-consumption scenario. The load shape is the biggest uncertainty, so we always show a range. */
export type Scenario = 'low' | 'mid' | 'high'

/** Optional numbers taken from the installer's quote. All are "as claimed by the installer". */
export interface QuoteClaims {
  /** Claimed annual generation of the whole system, kWh/year. */
  annualYieldKwh?: number
  /** Claimed bill savings per month, RM/month. */
  monthlySavingsRm?: number
  /** Claimed payback period, years. */
  paybackYears?: number
  /** Rebate amount the quote mentions, RM. */
  rebateRm?: number
  /** Whether the quoted price already has that rebate deducted. */
  rebateDeductedFromPrice?: boolean
  /** Value the installer says they used per exported kWh, RM/kWh (if the quote states it). */
  exportValueAssumedRmPerKwh?: number
}

/** Finance knobs. Every field is optional; the engine fills defaults and reports them in `assumptions`. */
export interface FinanceOptions {
  /** Panel output loss per year, % (e.g. 0.5). */
  degradationPctPerYear?: number
  /** Year in which the inverter is replaced (1-based). */
  inverterReplacementYear?: number
  /** Inverter replacement cost, RM. */
  inverterReplacementCostRm?: number
  /**
   * Electricity price escalation per year, % (scenarios 0 / 2 / 4). One SimResult uses ONE
   * escalation rate (reported in `assumptions`); to compare scenarios the UI runs the engine
   * once per rate — it is pure and runs client-side.
   */
  tariffEscalationPctPerYear?: number
  /** Discount rate for NPV, % per year. */
  discountRatePct?: number
  /** Analysis horizon, years. */
  horizonYears?: number
}

export interface SimInput {
  /** Latitude, decimal degrees (north positive). */
  lat: number
  /** Longitude, decimal degrees (east positive). */
  lon: number
  /** Roof/panel tilt from horizontal, degrees: 0 = flat, 90 = vertical. */
  tiltDeg: number
  /**
   * Direction the panels FACE, compass bearing in degrees, clockwise from north:
   * 0 = north, 90 = east, 180 = south, 270 = west.
   * (PVGIS uses a different convention; the engine converts. Do not pass PVGIS "aspect" here.)
   */
  azimuthDeg: number
  /** System size, kWp (DC panel rating). */
  systemKwp: number
  /** Inverter rating, kW AC, if the quote states it. ATAP limits/rebates may be per kWac. */
  inverterKwac?: number
  phase: Phase
  /** Household consumption from the last 12 TNB bills, kWh per month, Jan..Dec (length 12). */
  monthlyKwh: number[]
  occupancy: OccupancyPreset
  /** Hours per night the air-conditioning runs (0–12). */
  airconNightHours: number
  /** Total price quoted for the system, RM (before any rebate). */
  systemPriceRm: number
  /** Whether to apply the rebate the household may be eligible for. */
  includeRebate: boolean
  quoteClaims?: QuoteClaims
  finance?: FinanceOptions
}

/** One row of the monthly table. */
export interface MonthRow {
  /** 1..12 */
  month: number
  /** Household consumption, kWh. */
  loadKwh: number
  /** Solar generation, kWh. */
  generationKwh: number
  /** Generation used directly by the house, kWh. */
  selfConsumedKwh: number
  /** Generation exported to the grid, kWh. */
  exportedKwh: number
  /** Energy imported from the grid after solar, kWh. */
  importedKwh: number
  /** TNB bill without solar, RM. */
  billBeforeRm: number | null
  /** TNB bill with solar under Solar ATAP, RM. */
  billAfterRm: number | null
  /** billBeforeRm − billAfterRm. */
  savingsRm: number | null
}

/** Full result for one self-consumption scenario. */
export interface ScenarioResult {
  scenario: Scenario
  /** Share of generation used on site, 0..1. */
  selfConsumptionRatio: number
  months: MonthRow[]
  year1SavingsRm: number | null
  /** Years until cumulative savings cover the net price; null = not within the horizon. */
  simplePaybackYears: number | null
  /** Same, using discounted cash flows. */
  discountedPaybackYears: number | null
  npvRm: number | null
  /** Internal rate of return, %; null if it doesn't exist. */
  irrPct: number | null
}

/** One point of the system-size sweep (mid scenario). */
export interface SizeSweepPoint {
  kwp: number
  /** Estimated price for this size, RM (scaled from the quote's RM/kWp). */
  priceRm: number
  npvRm: number | null
  simplePaybackYears: number | null
  year1SavingsRm: number | null
}

export type FlagSeverity = 'info' | 'warning' | 'critical'

export type FlagId =
  | 'yield_above_sanity_range'
  | 'savings_assume_full_offset'
  | 'payback_shorter_than_optimistic'
  | 'system_larger_than_optimal'
  | 'rebate_counted_wrongly'
  | 'exceeds_phase_limit'

/** A problem found when comparing the installer's claims to our simulation. */
export interface Flag {
  id: FlagId
  severity: FlagSeverity
  /** Short headline. */
  title: string
  /** Plain-language explanation for the homeowner. */
  explanation: string
  /** A question the homeowner can ask the installer. */
  questionForInstaller: string
}

/** A modelling assumption shown to the user (e.g. "system losses 14 %"). */
export interface Assumption {
  id: string
  label: string
  value: number | string | boolean
  unit: string
  source: string
}

/** A tariff/scheme constant the result depends on that has not been verified yet. */
export interface UnverifiedConstant {
  /** e.g. "tariff.energyChargeTier1" */
  id: string
  label: string
  /** Where it must be checked (official page). */
  source: string
}

export type SolarDataSource = 'PVGIS-ERA5' | 'NASA-POWER' | 'mock'

export interface SimResult {
  /** True when this result is fake (src/lib/mock.ts). The UI must say so. */
  isMock: boolean
  input: SimInput
  solar: {
    source: SolarDataSource
    /** Weather year used for the hourly simulation. */
    weatherYear: number
    /** Annual generation per kWp for that year, kWh/kWp. */
    annualKwhPerKwp: number
    /** Annual generation of the whole system in year 1, kWh. */
    annualGenerationKwh: number
  }
  /** The headline scenario the UI should lead with. Always 'mid' for now. */
  headline: Scenario
  scenarios: Record<Scenario, ScenarioResult>
  /** Size sweep from 1 kWp to the phase limit in 0.5 kWp steps (mid scenario). */
  sizeSweep: SizeSweepPoint[]
  /** NPV-optimal size from the sweep, kWp; null if NPV can't be computed. */
  bestSizeKwp: number | null
  flags: Flag[]
  assumptions: Assumption[]
  /** Non-empty → the UI shows a warning banner. */
  unverifiedConstants: UnverifiedConstant[]
}
