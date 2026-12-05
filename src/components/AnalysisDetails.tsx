import { useI18n } from '../lib/i18n'
import { ChevronDown, MessageSquareText, Pencil } from 'lucide-react'
import { monthSource, sourceLabels } from '../lib/smartInputs'
import { InputAssumptions } from './InputProvenance'
import { usageOptions } from '../lib/calculatorForm'
import type { CalculatorFormValues } from '../lib/calculatorForm'
import { DEMO_LABEL, formatMoney, formatNumber, formatPayback } from '../lib/solarAnalysis'
import type { SolarAnalysis } from '../lib/solarAnalysis'
import { localizeEngineText, type Translate } from '../lib/locales/engineText'
import './analysisDetails.css'

type InputProps = { values: CalculatorFormValues }
type AnalysisProps = InputProps & { analysis: SolarAnalysis }
type Detail = { label: string; value: string }

function DataList({ items }: { items: Detail[] }) {
  const { t } = useI18n()
  return (
    <dl className="analysis-data-list">
      {items.map(({ label, value }, index) => (
        <div key={label + index}><dt>{localizeEngineText(label, t)}</dt><dd>{localizeEngineText(value, t)}</dd></div>
      ))}
    </dl>
  )
}

function numericEntry(text: string) {
  if (!text.trim()) return null
  const value = Number(text.replaceAll(',', ''))
  return Number.isFinite(value) ? value : null
}

function entry(text: string, unit: string, t: Translate) {
  const value = numericEntry(text)
  if (value === null) return 'Not provided'
  return unit === 'RM' ? formatMoney(value) : `${formatNumber(value)} ${t(unit)}`
}

function householdFields(values: CalculatorFormValues, t: Translate, locale: string): Detail[] {
  const usage = usageOptions.find(option => option.value === values.daytimeUsage)
  const month = new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' })
  const readings = values.monthlyKwh.map((amount, i) => month.format(Date.UTC(2024, i, 1)) + ' ' + t(entry(amount, 'kWh', t))
    + (monthSource(values, i) === 'bill' ? '' : ' (' + t(sourceLabels[monthSource(values, i)]) + ')'))
  return [
    { label: 'Location', value: values.location || 'Not provided' },
    { label: 'Latitude, longitude', value: values.latitude && values.longitude ? values.latitude + '°, ' + values.longitude + '°' : 'Not provided' },
    { label: 'Monthly TNB bill supplied for reference', value: entry(values.monthlyBillMyr, 'RM', t) },
    { label: values.provenance?.monthSources?.some(source => source !== 'bill') ? 'Monthly consumption used in the model' : 'Monthly consumption from bills', value: values.monthlyKwh.some(text => text.trim()) ? readings.join(' · ') : 'Not provided' },
    { label: 'Electricity supply', value: values.phase === 'single' ? 'Single-phase' : values.phase === 'three' ? 'Three-phase' : 'Not provided' },
    { label: 'Air-conditioning each night', value: entry(values.airconNightHours, 'hours', t) },
    { label: 'Panel tilt', value: entry(values.tiltDeg, 'degrees', t) },
    { label: 'Panel direction clockwise from north', value: entry(values.azimuthDeg, 'degrees', t) },
    { label: 'Daytime electricity use', value: usage?.title ?? 'Not provided' },
    { label: 'Quoted system capacity', value: entry(values.quotedSystemSizeKwp, 'kWp', t) },
    { label: 'Quoted inverter capacity', value: entry(values.inverterKwac, 'kWac', t) },
    { label: 'Quoted price before rebates', value: entry(values.quotedPriceMyr, 'RM', t) },
    { label: 'Apply modeled rebate', value: values.includeRebate === 'yes' ? 'Yes' : values.includeRebate === 'no' ? 'No' : 'Not provided' },
  ]
}

export function HouseholdSummary({ values }: InputProps) {
  const { t, locale } = useI18n()
  return (
    <section className="analysis-panel analysis-detail" aria-labelledby="submitted-heading">
      <p className="analysis-label">{t("Your inputs")}</p>
      <h2 id="submitted-heading">{t("Household and quotation")}</h2>
      <InputAssumptions values={values} />
      <DataList items={householdFields(values, t, locale)} />
    </section>
  )
}

function years(value: number, t: Translate) {
  return `${formatNumber(value)} ${t(value === 1 ? 'year' : 'years')}`
}

function claimComparison(claim: number | null, estimate: number | null, kind: 'money' | 'years', demo: boolean, t: Translate) {
  if (claim === null) return 'No installer claim was provided.'
  if (estimate === null || !Number.isFinite(estimate)) return 'The estimate is unavailable for comparison.'
  const benchmark = t(demo ? 'illustrative estimate' : 'estimate')
  const difference = claim - estimate
  if (difference === 0) return t('The claim matches the {benchmark}.', { benchmark })
  const amount = Math.abs(difference)
  if (formatNumber(amount) === formatNumber(0)) {
    const precision = kind === 'money' ? 'RM 0.01' : years(0.01, t)
    return t('The claim and {benchmark} differ by less than {precision}.', { benchmark, precision })
  }
  if (kind === 'money') {
    return t(difference > 0 ? 'The claim is {amount} higher than the {benchmark}.' : 'The claim is {amount} lower than the {benchmark}.', { amount: formatMoney(amount), benchmark })
  }
  return t(difference > 0 ? 'The claimed payback is {amount} longer than the {benchmark}.' : 'The claimed payback is {amount} shorter than the {benchmark}.', { amount: years(amount, t), benchmark })
}

export function InstallerClaims({ values, analysis, onReview }: AnalysisProps & { onReview: () => void }) {
  const { t } = useI18n()
  const savings = numericEntry(values.claimedMonthlySavingsMyr)
  const payback = numericEntry(values.claimedPaybackYears)
  const demo = analysis.source === 'demo'
  const rows = [
    {
      title: 'Monthly electricity savings',
      claim: savings === null ? 'Not provided' : formatMoney(savings),
      estimate: formatMoney(analysis.monthlySavingsRm),
      difference: claimComparison(savings, analysis.monthlySavingsRm, 'money', demo, t),
    },
    {
      title: 'Investment payback',
      claim: payback === null ? 'Not provided' : years(payback, t),
      estimate: formatPayback(analysis.payback, t),
      difference: payback !== null && analysis.payback.status === 'not-reached'
        ? 'A time difference is unavailable because the model does not reach payback.'
        : claimComparison(payback, analysis.payback.status === 'reached' ? analysis.payback.years : null, 'years', demo, t),
    },
  ]
  return (
    <section className="analysis-panel analysis-detail" aria-labelledby="claims-heading">
      <h2 id="claims-heading">{t("Installer claim comparison")}</h2>
      {demo && <p className="analysis-disclosure">{t(DEMO_LABEL)}</p>}
      {savings === null && payback === null ? (
        <p className="detail-copy">{t("No installer claim was provided. You can add the monthly savings or payback period from your quotation.")}</p>
      ) : (
        <>
          <p className="detail-copy">{t(demo
            ? 'Your claims are shown beside a fixed example. An assessment of your quotation requires an estimate for your home.'
            : 'Compare the figures supplied by your installer with the model’s estimate for your home.')}</p>
          <div className="claim-comparisons">
            {rows.map(row => (
              <section className="claim-comparison" key={row.title}>
                <h3>{t(row.title)}</h3>
                <DataList items={[
                  { label: 'Installer claim', value: row.claim },
                  { label: demo ? 'Illustrative estimate' : 'Independent estimate', value: row.estimate },
                ]} />
                <p>{t(row.difference)}</p>
              </section>
            ))}
          </div>
        </>
      )}
      <button type="button" className="analysis-edit-claims" onClick={onReview}>
        <Pencil size={15} aria-hidden="true" /> {t("Edit quotation inputs")}
      </button>
    </section>
  )
}

function ReportNotes({ title, notes, fallback }: { title: string; notes: string[]; fallback: string }) {
  const { t } = useI18n()
  return (
    <div className="analysis-note-group">
      <h3>{t(title)}</h3>
      {notes.length ? <ul>{notes.map((note, index) => <li key={index}>{localizeEngineText(note, t)}</li>)}</ul> : <p>{t(fallback)}</p>}
    </div>
  )
}

export function CalculationTransparency({ values, analysis }: AnalysisProps) {
  const { t, locale } = useI18n()
  const demo = analysis.source === 'demo'
  return (
    <details className="analysis-panel analysis-detail analysis-transparency">
      <summary>
        <h2>{t("How We Calculated This")}</h2><ChevronDown size={20} aria-hidden="true" />
      </summary>
      <div className="analysis-audit">
        <p>{t(demo
          ? 'The dashboard uses an illustrative dataset independent of the details you entered.'
          : 'The model matches estimated hourly household demand with solar production. It calculates monthly bills from those energy flows. The bill amount you entered is a reference for comparison.')}</p>
        <div>
          <h3>{t("User-provided information")}</h3>
          <DataList items={[
            ...householdFields(values, t, locale),
            { label: 'Installer’s claimed monthly savings', value: entry(values.claimedMonthlySavingsMyr, 'RM', t) },
            { label: 'Installer’s claimed payback', value: entry(values.claimedPaybackYears, 'years', t) },
          ]} />
        </div>
        <div>
          <h3>{t("Model assumptions")}</h3>
          <InputAssumptions values={values} />
          {analysis.assumptions.length
            ? <DataList items={analysis.assumptions} />
            : <p>{t("Solar generation, TNB billing and Solar ATAP assumptions were not supplied.")}</p>}
        </div>
        <div className="analysis-notes-grid">
          <ReportNotes title="Data sources" notes={analysis.sources} fallback="No data sources were supplied." />
          <ReportNotes title="Policy and tariff effective dates" notes={analysis.effectiveDates} fallback="No effective dates were supplied." />
          <ReportNotes title="Model limitations" notes={analysis.limitations} fallback="The model did not supply its limitations." />
          {analysis.warnings.length > 0 && <ReportNotes title="Items to verify" notes={analysis.warnings} fallback="" />}
        </div>
        <p className="audit-footnote">{t("Estimates are for planning. Financial outcomes are not guaranteed.")}</p>
      </div>
    </details>
  )
}

const questions = [
  'What household usage and billing assumptions did you use to estimate savings?',
  'How many kWh do you expect the system to generate each year?',
  'Which panel, inverter and workmanship warranties are included?',
  'Who pays for maintenance and inverter replacement?',
  'How did you account for electricity exported to the grid and any credits?',
  'Does the quoted price include all installation costs?',
]

export function BeforeYouDecide() {
  const { t } = useI18n()
  return (
    <section className="analysis-panel analysis-detail" aria-labelledby="decide-heading">
      <h2 id="decide-heading">{t("Before You Decide")}</h2>
      <p className="detail-copy">{t("Ask your installer to put these answers in writing.")}</p>
      <ul className="installer-questions">
        {questions.map(question => (
          <li key={question}><MessageSquareText size={17} aria-hidden="true" /><span>{t(question)}</span></li>
        ))}
      </ul>
    </section>
  )
}
