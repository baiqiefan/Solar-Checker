import { ChevronDown, MessageSquareText, Pencil } from 'lucide-react'
import { usageOptions } from '../lib/calculatorForm'
import type { CalculatorFormValues } from '../lib/calculatorForm'
import { DEMO_LABEL, formatMoney, formatNumber, formatPayback } from '../lib/solarAnalysis'
import type { SolarAnalysis } from '../lib/solarAnalysis'
import './analysisDetails.css'

type InputProps = { values: CalculatorFormValues }
type AnalysisProps = InputProps & { analysis: SolarAnalysis }
type Detail = { label: string; value: string }

function DataList({ items }: { items: Detail[] }) {
  return (
    <dl className="analysis-data-list">
      {items.map(({ label, value }, index) => (
        <div key={label + index}><dt>{label}</dt><dd>{value}</dd></div>
      ))}
    </dl>
  )
}

function numericEntry(text: string) {
  if (!text.trim()) return null
  const value = Number(text.replaceAll(',', ''))
  return Number.isFinite(value) ? value : null
}

function entry(text: string, unit: string) {
  const value = numericEntry(text)
  if (value === null) return 'Not provided'
  return unit === 'RM' ? formatMoney(value) : `${formatNumber(value)} ${unit}`
}

function householdFields(values: CalculatorFormValues): Detail[] {
  const usage = usageOptions.find(option => option.value === values.daytimeUsage)
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const readings = values.monthlyKwh.map((amount, i) => months[i] + ' ' + entry(amount, 'kWh'))
  return [
    { label: 'Location', value: values.location || 'Not provided' },
    { label: 'Latitude, longitude', value: values.latitude && values.longitude ? values.latitude + '°, ' + values.longitude + '°' : 'Not provided' },
    { label: 'Monthly TNB bill supplied for reference', value: entry(values.monthlyBillMyr, 'RM') },
    { label: 'Monthly consumption from bills', value: values.monthlyKwh.some(text => text.trim()) ? readings.join(' · ') : 'Not provided' },
    { label: 'Electricity supply', value: values.phase === 'single' ? 'Single-phase' : values.phase === 'three' ? 'Three-phase' : 'Not provided' },
    { label: 'Air-conditioning each night', value: entry(values.airconNightHours, 'hours') },
    { label: 'Panel tilt', value: entry(values.tiltDeg, 'degrees') },
    { label: 'Panel direction clockwise from north', value: entry(values.azimuthDeg, 'degrees') },
    { label: 'Daytime electricity use', value: usage?.title ?? 'Not provided' },
    { label: 'Quoted system capacity', value: entry(values.quotedSystemSizeKwp, 'kWp') },
    { label: 'Quoted inverter capacity', value: entry(values.inverterKwac, 'kWac') },
    { label: 'Quoted price before rebates', value: entry(values.quotedPriceMyr, 'RM') },
    { label: 'Apply modeled rebate', value: values.includeRebate === 'yes' ? 'Yes' : values.includeRebate === 'no' ? 'No' : 'Not provided' },
  ]
}

export function HouseholdSummary({ values }: InputProps) {
  return (
    <section className="analysis-panel analysis-detail" aria-labelledby="submitted-heading">
      <p className="analysis-label">Your inputs</p>
      <h2 id="submitted-heading">Household and quotation</h2>
      <DataList items={householdFields(values)} />
    </section>
  )
}

function years(value: number) {
  return `${formatNumber(value)} ${value === 1 ? 'year' : 'years'}`
}

function claimComparison(claim: number | null, estimate: number | null, kind: 'money' | 'years', demo: boolean) {
  if (claim === null) return 'No installer claim was provided.'
  if (estimate === null || !Number.isFinite(estimate)) return 'The estimate is unavailable for comparison.'
  const benchmark = demo ? 'illustrative estimate' : 'estimate'
  const difference = claim - estimate
  if (difference === 0) return `The claim matches the ${benchmark}.`
  const amount = Math.abs(difference)
  if (formatNumber(amount) === formatNumber(0)) {
    const precision = kind === 'money' ? 'RM 0.01' : '0.01 years'
    return `The claim and ${benchmark} differ by less than ${precision}.`
  }
  if (kind === 'money') {
    return `The claim is ${formatMoney(amount)} ${difference > 0 ? 'higher' : 'lower'} than the ${benchmark}.`
  }
  return `The claimed payback is ${years(amount)} ${difference > 0 ? 'longer' : 'shorter'} than the ${benchmark}.`
}

export function InstallerClaims({ values, analysis, onReview }: AnalysisProps & { onReview: () => void }) {
  const savings = numericEntry(values.claimedMonthlySavingsMyr)
  const payback = numericEntry(values.claimedPaybackYears)
  const demo = analysis.source === 'demo'
  const rows = [
    {
      title: 'Monthly electricity savings',
      claim: savings === null ? 'Not provided' : formatMoney(savings),
      estimate: formatMoney(analysis.monthlySavingsRm),
      difference: claimComparison(savings, analysis.monthlySavingsRm, 'money', demo),
    },
    {
      title: 'Investment payback',
      claim: payback === null ? 'Not provided' : years(payback),
      estimate: formatPayback(analysis.payback),
      difference: payback !== null && analysis.payback.status === 'not-reached'
        ? 'A time difference is unavailable because the model does not reach payback.'
        : claimComparison(payback, analysis.payback.status === 'reached' ? analysis.payback.years : null, 'years', demo),
    },
  ]
  return (
    <section className="analysis-panel analysis-detail" aria-labelledby="claims-heading">
      <h2 id="claims-heading">Installer claim comparison</h2>
      {demo && <p className="analysis-disclosure">{DEMO_LABEL}</p>}
      {savings === null && payback === null ? (
        <p className="detail-copy">No installer claim was provided. You can add the monthly savings or payback period from your quotation.</p>
      ) : (
        <>
          <p className="detail-copy">{demo
            ? 'Your claims are shown beside a fixed example. An assessment of your quotation requires an estimate for your home.'
            : 'Compare the figures supplied by your installer with the model’s estimate for your home.'}</p>
          <div className="claim-comparisons">
            {rows.map(row => (
              <section className="claim-comparison" key={row.title}>
                <h3>{row.title}</h3>
                <DataList items={[
                  { label: 'Installer claim', value: row.claim },
                  { label: demo ? 'Illustrative estimate' : 'Independent estimate', value: row.estimate },
                ]} />
                <p>{row.difference}</p>
              </section>
            ))}
          </div>
        </>
      )}
      <button type="button" className="analysis-edit-claims" onClick={onReview}>
        <Pencil size={15} aria-hidden="true" /> Edit quotation inputs
      </button>
    </section>
  )
}

function ReportNotes({ title, notes, fallback }: { title: string; notes: string[]; fallback: string }) {
  return (
    <div className="analysis-note-group">
      <h3>{title}</h3>
      {notes.length ? <ul>{notes.map((note, index) => <li key={index}>{note}</li>)}</ul> : <p>{fallback}</p>}
    </div>
  )
}

export function CalculationTransparency({ values, analysis }: AnalysisProps) {
  const demo = analysis.source === 'demo'
  return (
    <details className="analysis-panel analysis-detail analysis-transparency">
      <summary>
        <h2>How We Calculated This</h2><ChevronDown size={20} aria-hidden="true" />
      </summary>
      <div className="analysis-audit">
        <p>{demo
          ? 'The dashboard uses an illustrative dataset independent of the details you entered.'
          : 'The model matches estimated hourly household demand with solar production. It calculates monthly bills from those energy flows. The bill amount you entered is a reference for comparison.'}</p>
        <div>
          <h3>User-provided information</h3>
          <DataList items={[
            ...householdFields(values),
            { label: 'Installer’s claimed monthly savings', value: entry(values.claimedMonthlySavingsMyr, 'RM') },
            { label: 'Installer’s claimed payback', value: entry(values.claimedPaybackYears, 'years') },
          ]} />
        </div>
        <div>
          <h3>Model assumptions</h3>
          {analysis.assumptions.length
            ? <DataList items={analysis.assumptions} />
            : <p>Solar generation, TNB billing and Solar ATAP assumptions were not supplied.</p>}
        </div>
        <div className="analysis-notes-grid">
          <ReportNotes title="Data sources" notes={analysis.sources} fallback="No data sources were supplied." />
          <ReportNotes title="Policy and tariff effective dates" notes={analysis.effectiveDates} fallback="No effective dates were supplied." />
          <ReportNotes title="Model limitations" notes={analysis.limitations} fallback="The model did not supply its limitations." />
          {analysis.warnings.length > 0 && <ReportNotes title="Items to verify" notes={analysis.warnings} fallback="" />}
        </div>
        <p className="audit-footnote">Estimates are for planning. Financial outcomes are not guaranteed.</p>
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
  return (
    <section className="analysis-panel analysis-detail" aria-labelledby="decide-heading">
      <h2 id="decide-heading">Before You Decide</h2>
      <p className="detail-copy">Ask your installer to put these answers in writing.</p>
      <ul className="installer-questions">
        {questions.map(question => (
          <li key={question}><MessageSquareText size={17} aria-hidden="true" /><span>{question}</span></li>
        ))}
      </ul>
    </section>
  )
}
