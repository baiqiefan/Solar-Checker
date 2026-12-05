import { emptyCalculatorForm, months, type CalculatorFormValues, type InputProvenance, type MonthSource } from './calculatorForm'
import { townCoordinates, towns } from './malaysiaTowns'
import { quoteNumber } from './quoteForm'

export const sourceLabels: Record<MonthSource, string> = {
  bill: 'Bill reading', average: 'Estimated from average', estimate: 'Edited estimate', example: 'Synthetic reading',
}

export type UsageInputs = Pick<CalculatorFormValues, 'monthlyKwh' | 'provenance'>

export function monthSource(values: UsageInputs, index: number): MonthSource {
  return values.provenance?.monthSources?.[index] ?? (values.provenance?.example ? 'example' : 'bill')
}

export function usageSummary(values: UsageInputs) {
  let actual = 0, estimated = 0, synthetic = 0, missing = 0, invalid = 0
  let mean = 0
  months.forEach((_, index) => {
    const text = values.monthlyKwh[index] ?? ''
    const amount = quoteNumber(text)
    if (!text.trim()) { missing++; return }
    if (amount === null) { invalid++; return }
    switch (monthSource(values, index)) {
      case 'bill':
        actual++
        mean += (amount - mean) / actual
        break
      case 'example': synthetic++; break
      default: estimated++
    }
  })
  const average = actual ? Number(mean.toFixed(2)) : null
  return { actual, estimated, synthetic, missing, invalid, completed: actual + estimated + synthetic, average }
}

function sources(values: UsageInputs) {
  return months.map((_, index) => monthSource(values, index))
}

export function changeMonth(values: CalculatorFormValues, index: number, text: string, fromBill = false): CalculatorFormValues {
  const monthlyKwh = [...values.monthlyKwh]
  const monthSources = sources(values)
  monthlyKwh[index] = text
  if (fromBill || !text.trim()) monthSources[index] = 'bill'
  else if (monthSources[index] === 'average') monthSources[index] = 'estimate'
  return { ...values, monthlyKwh, provenance: { ...values.provenance, monthSources } }
}

export function fillMissingMonths(values: CalculatorFormValues): CalculatorFormValues {
  const { average, missing } = usageSummary(values)
  if (average === null || !missing) return values
  const monthSources = sources(values)
  const monthlyKwh = values.monthlyKwh.map((text, i) => {
    if (text.trim()) return text
    monthSources[i] = 'average'
    return String(average)
  })
  return { ...values, monthlyKwh, provenance: { ...values.provenance, monthSources } }
}

export function undoAverageFill(values: CalculatorFormValues): CalculatorFormValues {
  const monthSources = sources(values)
  const monthlyKwh = values.monthlyKwh.map((text, i) => {
    if (monthSources[i] !== 'average') return text
    monthSources[i] = 'bill'
    return ''
  })
  return { ...values, monthlyKwh, provenance: { ...values.provenance, monthSources } }
}

const flags = ['example', 'phaseAssumed', 'tiltAssumed', 'bearingAssumed'] as const
const allowedSources = ['bill', 'average', 'estimate', 'example']

export function restoreProvenance(raw: unknown): InputProvenance | undefined {
  if (raw === undefined) return undefined // Older sessions contained only manually entered readings.
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Invalid input provenance')
  const saved = raw as Record<string, unknown>
  const result: InputProvenance = {}
  for (const key of flags) {
    if (saved[key] === true) result[key] = true
    else if (saved[key] !== undefined && saved[key] !== false) throw new Error('Invalid input assumption')
  }
  if (saved.monthSources !== undefined) {
    const list = saved.monthSources
    if (!Array.isArray(list) || list.length !== 12 || !list.every(source => allowedSources.includes(source))) {
      throw new Error('Invalid monthly sources')
    }
    result.monthSources = [...list]
  }
  return result
}

export function sameInputSources(a: UsageInputs, b: UsageInputs): boolean {
  return flags.every(key => !!a.provenance?.[key] === !!b.provenance?.[key])
    && months.every((_, i) => monthSource(a, i) === monthSource(b, i))
}

export function hasCalculatorInputs(values: CalculatorFormValues) {
  return !!values.provenance?.example || values.monthlyKwh.some(text => text.trim())
    || Object.entries(values).some(([key, value]) => key !== 'provenance' && typeof value === 'string' && value.trim())
}

export function createExampleHousehold(): CalculatorFormValues {
  const raub = towns.find(place => place.name === 'Raub')!
  return {
    ...emptyCalculatorForm, ...townCoordinates(raub),
    monthlyKwh: ['650', '630', '670', '710', '730', '700', '690', '685', '675', '660', '665', '695'],
    phase: 'single', daytimeUsage: 'low', airconNightHours: '8', quotedSystemSizeKwp: '5',
    quotedPriceMyr: '18000', inverterKwac: '5', tiltDeg: '15', azimuthDeg: '180', includeRebate: 'no',
    claimedMonthlySavingsMyr: '300', claimedPaybackYears: '5',
    provenance: { example: true, phaseAssumed: true, tiltAssumed: true, bearingAssumed: true, monthSources: months.map(() => 'example') },
  }
}
