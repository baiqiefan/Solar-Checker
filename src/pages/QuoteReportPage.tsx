import { localizeQuoteModelText } from '../lib/locales/quote'
import { localizeEngineText } from '../lib/locales/engineText'
import { useI18n } from '../lib/i18n'
import { useState } from 'react'
import { CheckCircle2, ChevronDown, CircleHelp, ClipboardList, Copy, FileQuestion, Hourglass, Info, Pencil, Plus, Printer, ScanLine } from 'lucide-react'
import QuoteCostChart from '../charts/QuoteCostChart'
import { quoteNumber, type QuoteValues } from '../lib/quoteForm'
import { reviewQuote, type Finding, type QuoteEstimate } from '../lib/quoteReview'
import { InputAssumptions, SyntheticNotice } from '../components/InputProvenance'
import { supportsQuoteComparison, type Household } from '../lib/quoteSession'
import { DEMO_LABEL, formatMoney, formatNumber } from '../lib/solarAnalysis'
import './quoteReport.css'

interface ReportProps {
  values: QuoteValues
  estimate: QuoteEstimate
  household?: Household | null
  exampleDerived?: boolean
  monthlyBillRm: number | null
  onEdit: () => void
  onCalculate: () => void
  onClear: () => void
  onRetry?: () => void
  demoAvailable?: boolean
  onToggleDemo?: () => void
}

const groups = [
  { label: 'Potential Inconsistency', icon: ScanLine },
  { label: 'Needs Clarification', icon: CircleHelp },
  { label: 'Information Missing', icon: FileQuestion },
  { label: 'Independent Estimate Pending', icon: Hourglass },
  { label: 'Consistent', icon: CheckCircle2 },
] as const

type Translate = ReturnType<typeof useI18n>['t']

function displayQuoteValue(t: Translate, raw: string, unit?: string) {
  if (!raw.trim()) return t('Not provided')
  if (!unit) return raw.trim()
  const amount = quoteNumber(raw)
  if (amount === null) return t('Not provided')
  return unit === 'RM' ? formatMoney(amount) : formatNumber(amount) + ' ' + t(amount === 1 && unit === 'years' ? 'year' : unit)
}

function triState(value: string) {
  return value === 'yes' ? 'Yes' : value === 'no' ? 'No' : 'Unknown'
}

function DataRows({ rows }: { rows: [string, string][] }) {
  const { t } = useI18n()
  return <dl className="qr-data">{rows.map(([label, value]) => <div key={label}><dt>{t(label)}</dt><dd>{value}</dd></div>)}</dl>
}

function Findings({ findings }: { findings: Finding[] }) {
  const { t } = useI18n()
  const first = groups.find(group => findings.some(f => f.category === group.label))
  const [expanded, setExpanded] = useState<Partial<Record<Finding['category'], boolean>>>({})
  return (
    <section className="qr-section" aria-labelledby="quote-findings-heading">
      <h2 id="quote-findings-heading">{t("Quotation findings")}</h2>
      <div className="qr-finding-groups">
        {groups.map(({ label, icon: Icon }) => {
          const items = findings.filter(item => item.category === label)
          if (!items.length) return null
          const id = 'qr-' + label.toLowerCase().replaceAll(' ', '-')
          const open = expanded[label] ?? (label === first?.label)
          return <section className="qr-finding-group" key={label}>
            <h3>
              <button type="button" className="qr-finding-toggle qr-interactive" aria-expanded={open} aria-controls={id}
                onClick={() => setExpanded(previous => ({ ...previous, [label]: !open }))}>
                <Icon size={18} aria-hidden="true" /><span>{t(label)}</span><small>{items.length}</small><ChevronDown size={17} aria-hidden="true" />
              </button>
              <span className="qr-print-only">{t(label)} ({items.length})</span>
            </h3>
            <div id={id} className="qr-finding-body" data-open={open}>
              {items.map(f => <article className="qr-finding" key={f.title}>
                <h4>{f.title}</h4>
                <p>{f.explanation}</p>
                <dl>
                  <div><dt>{t("Evidence")}</dt><dd>{f.evidence}</dd></div>
                  <div><dt>{t("Why it matters")}</dt><dd>{f.why}</dd></div>
                  {f.question && <div><dt>{t("Next action")}</dt><dd>{f.question}</dd></div>}
                </dl>
              </article>)}
            </div>
          </section>
        })}
      </div>
    </section>
  )
}

export function questionsToText(questions: string[]) {
  return questions.map((question, index) => (index + 1) + '. ' + question).join('\n')
}

function InstallerQuestions({ questions }: { questions: string[] }) {
  const { t } = useI18n()
  const [feedback, setFeedback] = useState<'idle' | 'copied' | 'manual'>('idle')
  const text = questionsToText(questions)
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setFeedback('copied')
    } catch {
      setFeedback('manual')
    }
  }
  return <section className="qr-section" aria-labelledby="quote-questions-heading">
    <div className="qr-section-top"><h2 id="quote-questions-heading">{t("Questions to ask the installer")}</h2>
      {questions.length > 0 && <button type="button" className="button button-secondary qr-interactive" onClick={copy}><Copy size={15} aria-hidden="true" />{t("Copy questions")}</button>}
    </div>
    {questions.length ? <ol className="qr-questions">{questions.map(q => <li key={q}>{q}</li>)}</ol>
      : <p className="qr-description">{t("The available checks raised no follow-up questions for the installer.")}</p>}
    <div className="qr-interactive" role="status">
      {feedback === 'copied' && <p>{t("Questions copied.")}</p>}
      {feedback === 'manual' && <label className="qr-copy-fallback">{t('Select and copy the questions below.')}
        <textarea readOnly value={text} rows={4} onFocus={event => event.target.select()} />
      </label>}
    </div>
  </section>
}

function estimateMessage(estimate: QuoteEstimate) {
  if ((estimate.status === 'unavailable' || estimate.status === 'error') && estimate.code) {
    switch (estimate.code) {
      case 'api-unavailable': return 'The solar data service is unavailable. You can retry and keep reviewing the figures you entered.'
      case 'engine-unavailable': return 'The calculation engine is unavailable in this build. The quotation checks use the figures you entered.'
      case 'missing-input': return 'The calculator needs more household or system details before it can compare these claims.'
      case 'invalid-result': return 'The calculation returned inconsistent or incomplete results. The report has withheld the estimates.'
      case 'calculation-failed': return 'The calculation could not finish. You can retry with your saved household and quotation details.'
    }
  }
  switch (estimate.status) {
    case 'demo': return 'An independent estimate for this quotation is unavailable. The comparison uses a fixed example installation.'
    case 'engine': return 'These estimates use the same household, roof and system as this quotation. Savings use the first model year and its average month. Payback uses the modeled simple payback period.'
    case 'outdated': return 'The previous calculator inputs differ from this quotation. Recalculate with the updated details to request a matching estimate.'
    case 'loading': return estimate.stage === 'calculating' ? 'Calculating the matching household estimate.' : 'Loading solar data for the matching household estimate.'
    case 'error': return 'The calculator could not return an estimate. You can still review all quotation checks.'
    default: return 'An independent estimate for this quotation is unavailable. The quotation checks use the figures you entered.'
  }
}

export default function QuoteReportPage({ values, estimate, monthlyBillRm, household, exampleDerived, onEdit, onCalculate, onClear, onRetry, demoAvailable, onToggleDemo }: ReportProps) {
  const { t, locale } = useI18n()
  const displayValue = (raw: string, unit?: string) => displayQuoteValue(t, raw, unit)
  const review = reviewQuote(values, monthlyBillRm, estimate, t)
  const missing = review.findings.filter(f => f.category === 'Information Missing').length
  const inconsistent = review.findings.filter(f => f.category === 'Potential Inconsistency').length
  const clarify = review.findings.filter(f => f.category === 'Needs Clarification').length
  const priorities = [
    inconsistent && t(inconsistent === 1 ? '{count} possible inconsistency' : '{count} possible inconsistencies', { count: inconsistent }),
    clarify && t(clarify === 1 ? '{count} point to clarify' : '{count} points to clarify', { count: clarify }),
    missing && t(missing === 1 ? '{count} missing-information item' : '{count} missing-information items', { count: missing }),
  ].filter(Boolean)
  const followup = review.findings.find(f => f.category === 'Potential Inconsistency') ?? review.findings.find(f => f.category === 'Needs Clarification')
  const analysis = 'analysis' in estimate ? estimate.analysis : null
  const demo = estimate.status === 'demo' || analysis?.source === 'demo'
  const provenance = t(estimateMessage(demo && analysis ? { status: 'demo', analysis } : estimate))
  const canModel = supportsQuoteComparison(values)
  const canRetry = (estimate.status === 'error' || (estimate.status === 'unavailable' && estimate.code === 'api-unavailable')) && !!onRetry
  const columns = ['Claim', 'Installer', demo ? 'Illustrative example' : 'Independent estimate', 'Absolute difference', 'Difference (%)', 'Explanation'].map(label => t(label))
  return (
    <main className="wrap quote-report">
      <header className="qr-heading">
        <div><p className="eyebrow"><span className="eyebrow-rule" />{t("Solar-Checker · Quote Checker")}</p>
          <h1>{t("Your Solar Quotation Review")}</h1>
          <p className="qr-issuer">{values.installerName}{values.reference && <span> · {t('Ref. {reference}', { reference: values.reference })}</span>}{values.quoteDate && <span> · <time dateTime={values.quoteDate}>{values.quoteDate}</time></span>}</p>
        </div>
        <div className="qr-actions qr-interactive">
          <button className="button button-primary" type="button" onClick={() => window.print()}><Printer size={17} aria-hidden="true" />{t("Print / Save as PDF")}</button>
          <button className="button button-secondary" type="button" onClick={onEdit}><Pencil size={16} aria-hidden="true" />{t("Edit quotation")}</button>
        </div>
      </header>

      {(exampleDerived || household?.provenance?.example) && <SyntheticNotice />}
      <section className="qr-overview qr-section" aria-labelledby="quote-overview-heading">
        <h2 id="quote-overview-heading">{t("Quotation summary")}</h2>
        <p>{priorities.length ? t('The checks found {summary}.', { summary: new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' }).format(priorities.map(String)) })
          : t('The available checks raised no arithmetic or completeness questions.')} {followup && t('First follow up on “{title}”.', { title: followup.title })}</p>
        <div className="qr-key-figures">
          <div><span>{t("Quoted installation price")}</span><strong>{displayValue(values.totalRm, 'RM')}</strong></div>
          <div><span>{t("Proposed system capacity")}</span><strong>{displayValue(values.systemKwp, 'kWp')}</strong></div>
          <div><span>{t("Quoted price per kWp")}</span><strong>{t(formatMoney(review.pricePerKwp))}</strong></div>
        </div>
        <DataRows rows={[
          ['Installer', displayValue(values.installerName)],
          ...(values.panelCount ? [['Panel count', displayValue(values.panelCount)] as [string, string]] : []),
          ['Solar panels', displayValue(values.panelBrand)], ['Inverter', displayValue(values.inverter)],
          ['Battery included', t(triState(values.batteryIncluded))],
          ['Claimed monthly savings', displayValue(values.monthlySavingsRm, 'RM')], ['Claimed payback', displayValue(values.paybackYears, 'years')],
        ]} />
        <p className="qr-method"><ClipboardList size={17} aria-hidden="true" /><span>{t("User-entered quotation · Rule-based consistency checks. Price per kWp describes this quotation only.")}</span></p>
        <p className="qr-summary-source">{demo && <strong>{t(DEMO_LABEL)}. </strong>}{provenance}</p>
      </section>

      <section className="qr-section" aria-labelledby="quote-specs-heading">
        <h2 id="quote-specs-heading">{t("Installation terms and warranties")}</h2>
        <DataRows rows={[
          ['Power per panel', displayValue(values.panelWp, 'Wp')],
          ...(values.batteryIncluded !== 'no' ? [['Battery capacity', displayValue(values.batteryKwh, 'kWh')] as [string, string]] : []),
          ['Taxes and additional charges included', t(triState(values.taxesIncluded))],
          ['Panel product warranty', displayValue(values.productWarrantyYears, 'years')], ['Panel performance warranty', displayValue(values.performanceWarrantyYears, 'years')],
          ['Inverter warranty', displayValue(values.inverterWarrantyYears, 'years')], ['Workmanship warranty', displayValue(values.workmanshipWarrantyYears, 'years')],
          ['Maintenance included', t(triState(values.maintenanceIncluded))], ['Annual maintenance cost', displayValue(values.annualMaintenanceRm, 'RM')],
        ]} />
      </section>
      <QuoteCostChart costs={review.costs} />

      <section className="qr-section" aria-labelledby="quote-comparison-heading">
        <h2 id="quote-comparison-heading">{t("Installer claims and estimates")}</h2>
        <div className={demo ? 'qr-provenance qr-demo' : 'qr-provenance'}><Info size={18} aria-hidden="true" />
          <div>{demo && <strong>{t(DEMO_LABEL)}</strong>}<p role="status">{provenance}</p>
            {!canModel && <p>{t(values.batteryIncluded === 'yes'
              ? 'The engine models solar without battery storage. This battery-inclusive quotation can be reviewed manually.'
              : 'Confirm that the installation excludes battery storage and associated battery costs before comparing its estimates.')}</p>}
          </div>
        </div>
        <p className="qr-description">{t("The percentage is the absolute difference divided by a positive estimate. A missing, zero or negative estimate has no percentage comparison.")}</p>
        <table className="qr-compare" aria-label={t("Installer claims and calculation comparison")}>
          <thead><tr>{columns.map(c => <th key={c} scope="col">{c}</th>)}</tr></thead>
          <tbody>{review.comparisons.map(row => <tr key={row.label}>
            <th scope="row">{row.label}</th>
            {[row.claim, row.estimate, row.absoluteDifference, row.percentageDifference, row.explanation].map((v, i) => <td data-label={columns[i + 1]} key={columns[i + 1]}>{v}</td>)}
          </tr>)}</tbody>
        </table>
        <div className="qr-actions qr-interactive">
          {!canModel && <button type="button" className="button button-secondary" onClick={onEdit}>{t("Review battery details")}</button>}
          {canRetry && <button type="button" className="button button-secondary" onClick={onRetry}>{t("Retry calculation")}</button>}
          {canModel && estimate.status !== 'engine' && estimate.status !== 'loading' && <button type="button" className="button button-secondary" onClick={onCalculate}>
            {t(estimate.status === 'outdated' ? 'Recalculate with this quotation' : 'Open Solar Calculator')}
          </button>}
          {demoAvailable && onToggleDemo && <button type="button" className="qr-link-button" aria-pressed={demo} onClick={onToggleDemo}>
            {t(demo ? 'Hide illustrative comparison' : 'Show illustrative comparison')}
          </button>}
        </div>
      </section>

      {review.modelChecks.length > 0 && <section className="qr-section" aria-labelledby="quote-model-checks">
        <h2 id="quote-model-checks">{t("Checks from the household model")}</h2>
        {review.modelChecks.map(flag => <div className="qr-finding" key={flag.id}>
          <h3>{localizeQuoteModelText(flag.title, t)}</h3><p>{localizeQuoteModelText(flag.explanation, t)}</p>
        </div>)}
      </section>}
      <Findings findings={review.findings} />
      <InstallerQuestions key={review.questions.join('\n')} questions={review.questions} />

      <section className="qr-section" aria-labelledby="quote-method-heading">
        <h2 id="quote-method-heading">{t("Assumptions and limitations")}</h2>
        <p className="qr-description">{t("The review checks arithmetic and completeness in your entries. A simple payback check compares the stated price with the installer’s annual savings. Financing, rebates and later costs may change that comparison.")}</p>
        {household && <InputAssumptions values={household} />}
        {analysis && <div className="qr-model-notes">
          {analysis.assumptions.length > 0 && <DataRows rows={analysis.assumptions.map(a => [localizeEngineText(a.label, t), localizeEngineText(a.value, t)])} />}
          {analysis.sources.length > 0 && <p><strong>{t("Data sources")}</strong> · {analysis.sources.map(source => localizeEngineText(source, t)).join(', ')}</p>}
          {analysis.effectiveDates.length > 0 && <p><strong>{t("Effective dates")}</strong> · {analysis.effectiveDates.map(date => localizeEngineText(date, t)).join(', ')}</p>}
          {[...analysis.limitations, ...analysis.warnings].map((note, i) => <p key={i}>{localizeEngineText(note, t)}</p>)}
        </div>}
        <p className="qr-description">{t("Missing details may already be covered in a separate agreement. Confirm them in writing. Savings and payback estimates are for planning.")}</p>
      </section>

      <section className="qr-next" aria-labelledby="quote-next-heading">
        <h2 id="quote-next-heading">{t("Next steps")}</h2>
        <p>{t(review.questions.length ? 'Send the questions above to your installer and update this review when you receive their reply.' : 'Keep a copy with your quotation and review the final terms before signing.')}</p>
        <div className="qr-actions qr-interactive">
          <button className="button button-secondary" onClick={onEdit} type="button"><Pencil size={15} aria-hidden="true" />{t("Update quotation")}</button>
          <button className="qr-link-button" onClick={onClear} type="button"><Plus size={16} aria-hidden="true" />{t("Start a new review")}</button>
        </div>
      </section>
    </main>
  )
}
