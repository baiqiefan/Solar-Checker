import type { Translate } from '../i18n'
export type { Translate } from '../i18n'

const patterns: [RegExp, string, string[]][] = [
  [/^Pending verification: (.+)$/, 'Pending verification: {item}', ['item']],
  [/^(PVGIS-ERA5|NASA-POWER) · weather year (\d+)$/, '{source} · weather year {year}', ['source', 'year']],
  [/^TNB domestic tariff: from ([\d-]+)$/, 'TNB domestic tariff: from {date}', ['date']],
  [/^Solar ATAP: from ([\d-]+)$/, 'Solar ATAP: from {date}', ['date']],
  [/^(.+) rebate: from ([\d-]+) to ([\d-]+)$/, '{rebate} rebate: from {start} to {end}', ['rebate', 'start', 'end']],
  [/^Announced rates, Jan-Dec (\d+)$/, 'Announced rates, Jan-Dec {year}', ['year']],
  [/^Inverter replacement cost, scaled up from ([\d.]+) kW$/, 'Inverter replacement cost, scaled up from {size} kW', ['size']],
  [/^Estimated rebate, subject to eligibility and available funds\. Commissioning deadline ([\d-]+)\. Payment is not guaranteed\.$/, 'Estimated rebate, subject to eligibility and available funds. Commissioning deadline {date}. Payment is not guaranteed.', ['date']],
  [/^One inverter replacement is included\. The cost you entered is RM([\d.]+)\.$/, 'One inverter replacement is included. The cost you entered is RM{cost}.', ['cost']],
  [/^(-?[\d.,]+(?: \/ \+[\d.]+)?) (years?|percentage points|%\/year|RM per kW)$/, '{value} {unit}', ['value', 'unit']],
]

// The engine owns these source strings. Translate known templates while preserving figures,
// citations and any new wording that has not yet been reviewed in both languages.
export function localizeEngineText(text: string, t: Translate): string {
  const exact = t(text)
  if (exact !== text) return exact
  for (const [pattern, template, keys] of patterns) {
    const match = pattern.exec(text)
    if (match) return t(template, Object.fromEntries(keys.map((key, i) => [key, t(match[i + 1])])))
  }
  return text
}
