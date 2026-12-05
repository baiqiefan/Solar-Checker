import { locations } from './calculatorForm.js'
import { quoteNumber } from './quoteForm.js'

export type DocumentType = 'bill' | 'quote'
export interface DocumentPage { page: number; text: string }
export type ExtractionStatus = 'extracted' | 'missing' | 'ambiguous' | 'invalid'
export interface ExtractionField {
  id: string
  value: string | null
  unit: string
  page: number | null
  evidence: string
  status: ExtractionStatus
}
export interface ExtractionResult {
  documentType: DocumentType
  packages: { label: string; fields: ExtractionField[] }[]
}

type Definition = { id: string; label: string; unit: string }
const bill: Definition[] = [
  { id: 'periodStart', label: 'Billing period start', unit: 'YYYY-MM-DD' },
  { id: 'periodEnd', label: 'Billing period end', unit: 'YYYY-MM-DD' },
  { id: 'billingMonth', label: 'Billing month', unit: 'YYYY-MM' },
  { id: 'billingDays', label: 'Billing days', unit: 'days' },
  { id: 'currentKwh', label: 'Current-period electricity consumption', unit: 'kWh' },
  { id: 'currentChargesRm', label: 'Current-period electricity charges', unit: 'RM' },
  { id: 'totalPayableRm', label: 'Total amount payable', unit: 'RM' },
  { id: 'outstandingRm', label: 'Outstanding balance', unit: 'RM' },
  { id: 'location', label: 'State or federal territory', unit: '' },
  { id: 'tariffCategory', label: 'Tariff category', unit: '' },
]
const quote: Definition[] = [
  { id: 'installerName', label: 'Installation company', unit: '' },
  { id: 'reference', label: 'Quotation reference', unit: '' },
  { id: 'quoteDate', label: 'Quotation date', unit: 'YYYY-MM-DD' },
  { id: 'systemKwp', label: 'Solar array DC capacity', unit: 'kWp' },
  { id: 'panelCount', label: 'Number of panels', unit: 'panels' },
  { id: 'panelWp', label: 'Power per panel', unit: 'Wp' },
  { id: 'panelBrand', label: 'Panel brand and model', unit: '' },
  { id: 'inverter', label: 'Inverter brand and model', unit: '' },
  { id: 'inverterKwac', label: 'Inverter AC capacity', unit: 'kW AC' },
  { id: 'batteryIncluded', label: 'Battery included', unit: '' },
  { id: 'batteryKwh', label: 'Battery capacity', unit: 'kWh' },
  { id: 'totalRm', label: 'Total quoted price', unit: 'RM' },
  { id: 'panelCostRm', label: 'Panel cost', unit: 'RM' },
  { id: 'inverterCostRm', label: 'Inverter cost', unit: 'RM' },
  { id: 'batteryCostRm', label: 'Battery cost', unit: 'RM' },
  { id: 'labourCostRm', label: 'Labour and installation', unit: 'RM' },
  { id: 'otherFeesRm', label: 'Additional fees', unit: 'RM' },
  { id: 'discountRm', label: 'Discount amount', unit: 'RM' },
  { id: 'taxRm', label: 'Tax amount', unit: 'RM' },
  { id: 'taxesIncluded', label: 'Taxes included', unit: '' },
  { id: 'monthlySavingsRm', label: 'Claimed monthly savings', unit: 'RM/month' },
  { id: 'annualSavingsRm', label: 'Claimed annual savings', unit: 'RM/year' },
  { id: 'paybackYears', label: 'Claimed payback period', unit: 'years' },
  { id: 'annualGenerationKwh', label: 'Claimed annual solar generation', unit: 'kWh/year' },
  { id: 'reductionPct', label: 'Claimed bill reduction', unit: '%' },
  { id: 'productWarrantyYears', label: 'Panel product warranty', unit: 'years' },
  { id: 'performanceWarrantyYears', label: 'Panel performance warranty', unit: 'years' },
  { id: 'inverterWarrantyYears', label: 'Inverter warranty', unit: 'years' },
  { id: 'workmanshipWarrantyYears', label: 'Workmanship warranty', unit: 'years' },
  { id: 'maintenanceIncluded', label: 'Maintenance included', unit: '' },
  { id: 'annualMaintenanceRm', label: 'Annual maintenance cost', unit: 'RM/year' },
]

export function fieldDefinitions(type: DocumentType): Definition[] { return type === 'bill' ? bill : quote }

const triStates = new Set(['taxesIncluded', 'maintenanceIncluded', 'batteryIncluded'])
const positive = new Set(['panelCount', 'panelWp', 'paybackYears', 'systemKwp', 'totalRm', 'batteryKwh', 'inverterKwac', 'billingDays'])
const monthNames = [
  ['january', 'januari', 'jan'], ['february', 'februari', 'feb'], ['march', 'mac', 'mar'], ['april', 'apr'],
  ['may', 'mei'], ['june', 'jun'], ['july', 'julai', 'jul'], ['august', 'ogos', 'aug', 'ogo'],
  ['september', 'sep', 'sept'], ['october', 'oktober', 'oct', 'okt'], ['november', 'nov'], ['december', 'disember', 'dec', 'dis'],
]

function normalized(text: string) { return text.normalize('NFKC').replace(/\s+/gu, ' ').trim().toLowerCase() }
function plain(text: unknown, max: number): text is string {
  return typeof text === 'string' && text.length <= max && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(text)
}
function objectWith(value: unknown, keys: string[]): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
    && Object.keys(value).length === keys.length && keys.every(k => Object.hasOwn(value, k))
}
function bad(): never { throw new Error('The extraction response could not be verified. Try again or enter the details manually.') }
function blank(d: Definition, status: ExtractionStatus = 'missing'): ExtractionField {
  return { id: d.id, value: null, unit: d.unit, page: null, evidence: '', status }
}

export function validFieldValue(d: Definition, value: string): boolean {
  if (!plain(value, 160) || !value.trim()) return false
  if (triStates.has(d.id)) return value === 'yes' || value === 'no' || value === 'unknown'
  if (d.id === 'location') return locations.includes(value)
  if (d.unit === '') return true
  if (d.unit === 'YYYY-MM') return /^\d{4}-(?:0[1-9]|1[0-2])$/.test(value)
  if (d.unit === 'YYYY-MM-DD') {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
    const t = Date.parse(value)
    return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === value
  }
  const n = quoteNumber(value)
  return n !== null && (!positive.has(d.id) || n > 0) && (d.unit !== '%' || n <= 100)
    && (!['days', 'panels'].includes(d.unit) || Number.isInteger(n))
}

function dateEvidence(value: string, evidence: string): boolean {
  const [y, m, day] = value.split('-')
  const names = monthNames[Number(m) - 1].join('|')
  if (day) {
    const d = Number(day)
    const pattern = `\\b(?:${y}[-/.]0?${Number(m)}[-/.]0?${d}|0?${d}[-/.]0?${Number(m)}[-/.]${y}|0?${d}[.,\\s-]+(?:${names})[.,\\s-]+${y}|(?:${names})[.,\\s-]+0?${d}[.,\\s-]+${y})\\b`
    return new RegExp(pattern, 'i').test(evidence)
  }
  return new RegExp(`\\b(?:${y}[-/]0?${Number(m)}|0?${Number(m)}[-/]${y}|(?:${names})[.\\s/-]+${y})\\b`, 'i').test(evidence)
}

const numberToken = /(?<![\d.,-])(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?(?![\d.,]|[a-zA-Z]\d)/g
const moneyUnit = /(?:RM|MYR)\s*\)?\s*[:=]?\s*$/i
const monthUnit = /month|bulan|\/mo\b|每月/i
const yearUnit = /year|annua|p\.?a\.?\b|yr\b|tahun|tahunan|每年/i
const currentChargeLabel = /current[- ]+(?:(?:billing|period|month|electricity|energy)[- ]+)*(?:charges?|bill|cost)|(?:caj|bil|amaun)(?: elektrik)? (?:semasa|tempoh ini)|(?:本期|当期|當期|本月)(?:电费|電費|费用|費用)/i
const payableLabel = /amount (?:due|payable)|total (?:amount )?(?:due|payable)|(?:jumlah|amaun) (?:perlu dibayar|kena dibayar|bayaran)|应付总额|應付總額|应缴总额|應繳總額/i
const balanceLabel = /outstanding|arrears|previous balance|balance (?:brought|carried) forward|tunggak|baki (?:sebelum|terdahulu|dibawa)|欠款|欠费|欠費|上期结余|上期結餘/i

function numericEvidence(d: Definition, value: string, excerpt: string): boolean {
  const n = quoteNumber(value)
  // A snippet containing two bill amount labels cannot identify which amount belongs to each.
  if (d.id === 'currentChargesRm' && (!currentChargeLabel.test(excerpt) || payableLabel.test(excerpt) || balanceLabel.test(excerpt))) return false
  if (d.id === 'totalPayableRm' && (!payableLabel.test(excerpt) || currentChargeLabel.test(excerpt) || balanceLabel.test(excerpt))) return false
  if (d.id === 'outstandingRm' && (!balanceLabel.test(excerpt) || currentChargeLabel.test(excerpt) || payableLabel.test(excerpt))) return false
  if (['monthlySavingsRm', 'annualSavingsRm'].includes(d.id) && !/sav(?:e|ing)|jimat|penjimatan/i.test(excerpt)) return false
  if (d.id === 'totalRm' && (!/\b(?:total|jumlah|price|harga)\b/i.test(excerpt)
    || /(?:panel|inverter|battery|bateri|labour|subtotal|sub-total|deposit|instalment)\s+(?:price|cost|amount|harga)|\b(?:subtotal|deposit|instalment)\b/i.test(excerpt))) return false
  if (d.id === 'currentKwh' && /histor(?:y|ical)|sejarah|battery|bateri|export|eksport|generation/i.test(excerpt)) return false
  if (d.unit.endsWith('/month') && !monthUnit.test(excerpt)) return false
  if (d.unit.endsWith('/year') && !yearUnit.test(excerpt)) return false
  for (const match of excerpt.matchAll(numberToken)) {
    if (quoteNumber(match[0]) !== n) continue
    const pre = excerpt.slice(0, match.index), post = excerpt.slice(match.index + match[0].length).trimStart()
    const unit = d.unit
    if (unit.startsWith('RM') && (moneyUnit.test(pre) || /^(?:RM|MYR)\b/i.test(post))) return true
    if (unit.startsWith('kWh') && /^kWh\b/i.test(post)) return true
    if (unit === 'kWp' && /^(?:kWp|kW\s*DC)\b/i.test(post)) return true
    if (unit === 'kW AC' && /^(?:kW\s*AC|kW\b)/i.test(post) && /inverter|penyongsang|\bAC\b/i.test(excerpt)) return true
    if (unit === 'Wp' && /^Wp\b/i.test(post)) return true
    if (unit === '%' && post.startsWith('%')) return true
    if (unit === 'years' && /^(?:years?|yrs?|tahun)\b/i.test(post)) return true
    if (unit === 'days' && (/^(?:days?|hari)\b/i.test(post) || /(?:hari|days)\s*[:=]?\s*$/i.test(pre))) return true
    if (unit === 'panels' && (/^(?:panels?|modules?|pcs?|units?|keping)\b/i.test(post)
       || /(?:panels?|modules?|bilangan panel)\s*[:=]?\s*$/i.test(pre))) return true
  }
  return false
}

function supported(d: Definition, value: string, excerpt: string): boolean {
  if (d.unit.startsWith('YYYY')) return dateEvidence(value, excerpt)
  if (triStates.has(d.id)) {
    const subject = d.id === 'batteryIncluded' ? /battery|bateri/i : d.id === 'taxesIncluded' ? /tax|cukai|sst/i : /maintenance|penyelenggaraan/i
    if (!subject.test(excerpt)) return false
    const neg = /\b(no|without|exclud\w*|not included|tidak termasuk|tiada)\b/i.test(excerpt)
    return value === 'no' ? neg : value === 'yes' && !neg && /\b(yes|included|including|termasuk|ya)\b/i.test(excerpt)
  }
  if (d.unit === '') return normalized(excerpt).includes(normalized(value))
  return numericEvidence(d, value, excerpt)
}

// Multiple options are importable only when the pages establish their sections.
// Interleaved or side-by-side alternatives need manual entry.
function packageScopes(labels: string[], pages: DocumentPage[]): Map<string, DocumentPage[]> {
  const scopes = new Map<string, DocumentPage[]>()
  if (labels.length === 1) {
    scopes.set(labels[0], pages)
    return scopes
  }
  let active = ''
  for (const label of labels) scopes.set(label, [])
  for (const page of pages) {
    for (const line of page.text.split(/\r?\n/)) {
      const text = normalized(line)
      const found = labels.filter(label => {
        const name = normalized(label)
        return [name, 'package ' + name, 'option ' + name, 'pakej ' + name, 'pilihan ' + name].some(heading =>
          text === heading || text.startsWith(heading + ':') || text.startsWith(heading + ' |') || text.startsWith(heading + ' -'))
      })
      if (found.length) active = found.length === 1 && !labels.some(label => label !== found[0] && text.includes(normalized(label))) ? found[0] : ''
      if (!active) continue
      const scope = scopes.get(active)!
      const last = scope.at(-1)
      if (last?.page === page.page) last.text += '\n' + line
      else scope.push({page: page.page, text: line})
    }
  }
  return scopes
}

export function parseExtraction(raw: unknown, type: DocumentType, pages: DocumentPage[]): ExtractionResult {
  if (typeof raw === 'string') { try { raw = JSON.parse(raw) } catch { bad() } }
  if (!objectWith(raw, ['documentType', 'packages']) || raw.documentType !== type || !Array.isArray(raw.packages)
    || raw.packages.length < 1 || raw.packages.length > 8 || (type === 'bill' && raw.packages.length !== 1)) bad()
  const defs = fieldDefinitions(type)
  const groups = raw.packages.map((p: unknown) => {
    if (!objectWith(p, ['label', 'fields']) || !plain(p.label, 80) || !p.label.trim() || !Array.isArray(p.fields) || p.fields.length > defs.length) bad()
    return {label: p.label.trim(), fields: p.fields as unknown[]}
  })
  const labels = groups.map(g => g.label)
  if (new Set(labels.map(normalized)).size !== labels.length) bad()
  const documentText = normalized(pages.map(p => p.text).join('\n'))
  if (labels.length > 1 && labels.some(label => !documentText.includes(normalized(label)))) bad()
  const scopes = packageScopes(labels, pages)
  // Recognizable printed option headings must not be folded into a single estimate.
  if (type === 'quote' && groups.length === 1) {
    const headings = pages.flatMap(p => [...p.text.matchAll(/(?:^|[\s|])(?:package|option|pakej|pilihan)\s+([a-z]\b|\d+\b)/gim)].map(m => m[1].toLowerCase()))
    if (new Set(headings).size > 1) bad()
    const named = new Set<string>()
    for (const p of pages) for (const line of p.text.split(/\r?\n/)) {
      const m = /^(?:package|option|pakej|pilihan)\s+([\w -]{1,40})(?:$|\s*[:|])/i.exec(line.trim())
      if (m && !/^(?:price|cost|details|total|includes|specification|discount|description)\b/i.test(m[1])) named.add(normalized(m[1]))
    }
    if (named.size > 1) bad()
  }
  return {documentType: type, packages: groups.map(group => {
    const fields = new Map<string, ExtractionField>()
    for (const obj of group.fields) {
      if (!objectWith(obj, ['id', 'value', 'unit', 'page', 'evidence', 'status']) || typeof obj.id !== 'string'
        || fields.has(obj.id) || !plain(obj.unit, 24) || !(obj.value === null || plain(obj.value, 160))
        || !(obj.page === null || (typeof obj.page === 'number' && Number.isSafeInteger(obj.page) && obj.page > 0))
        || !plain(obj.evidence, 300) || !['extracted','missing','ambiguous','invalid'].includes(String(obj.status))) bad()
      const d = defs.find(item => item.id === obj.id)
      if (!d) bad()
      let field = blank(d, obj.status as ExtractionStatus)
      if (obj.status !== 'missing') {
        const excerpt = normalized(obj.evidence)
        const page = scopes.get(group.label)?.find(p => p.page === obj.page)
        const privateLine = /customer(?:'s)? name|account (?:no\.?|number)|meter (?:no\.?|number)|no\.? akaun|nombor akaun|alamat pelanggan|nama pelanggan|kad pengenalan|[\w.+-]+@[\w.-]+\.[a-z]{2,}|\b\d{6}-\d{2}-\d{4}\b/i.test(obj.evidence)
        const grounded = !!excerpt && !privateLine && page && normalized(page.text).includes(excerpt)
        if (!grounded || d.unit !== obj.unit) field = blank(d, 'invalid')
        else if (obj.status === 'extracted' && (typeof obj.value !== 'string' || !validFieldValue(d, obj.value) || !supported(d, obj.value, obj.evidence))) {
          field = {...blank(d, 'invalid'), page: page.page, evidence: obj.evidence}
        } else {
          field = {...field, value: obj.status === 'extracted' ? obj.value as string : null, page: page.page, evidence: obj.evidence}
        }
      }
      fields.set(d.id, field)
    }
    const label = labels.length > 1 || documentText.includes(normalized(group.label)) ? group.label : type === 'bill' ? 'Electricity bill' : 'Solar quotation'
    return {label, fields: defs.map(d => fields.get(d.id) ?? blank(d))}
  })}
}
