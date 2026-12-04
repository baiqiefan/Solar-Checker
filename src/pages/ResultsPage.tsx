import { useRef } from 'react'
import { Info, PencilLine, Plus, TriangleAlert } from 'lucide-react'
import BillComparisonChart from '../charts/BillComparisonChart'
import EnergyBreakdown from '../charts/EnergyBreakdown'
import PaybackProjection from '../charts/PaybackProjection'
import { BeforeYouDecide, CalculationTransparency, HouseholdSummary, InstallerClaims } from '../components/AnalysisDetails'
import FinancialMetrics from '../components/FinancialMetrics'
import type { AnalysisState } from '../lib/analysisRequest'
import type { CalculatorFormValues } from '../lib/calculatorForm'
import { DEMO_LABEL } from '../lib/solarAnalysis'
import './results.css'

interface ResultsPageProps {
  values: CalculatorFormValues
  onReview: () => void
  onStartNew: () => void

  state: AnalysisState
  onRetry: () => void
}

const issueMessages = {
  'missing-input': ['More information is needed', 'Review your household, roof and quotation details to complete the calculation.'],
  'api-unavailable': ['Solar data is unavailable', 'The solar data service could not supply hourly weather data for this site. Your entries are saved in this tab. Try again later.'],
  'engine-unavailable': ['Calculation engine unavailable', 'This build is missing the calculation engine. Your inputs and manual quotation review are still available.'],
  'invalid-result': ['Calculation result unavailable', 'The result failed its consistency checks. You can review your inputs or retry the calculation.'],
  'calculation-failed': ['The analysis could not be completed', 'Your entries are still here. Try again or review your inputs.'],
} as const

function AnalysisPending({ state, onRetry, onReview }: Pick<ResultsPageProps, 'onReview' | 'onRetry'> & { state: Exclude<AnalysisState, {status: 'ready'}> }) {
  if (state.status === 'loading') {
    const stage = state.stage
    return <section className="analysis-panel analysis-state" role="status" aria-live="polite" aria-busy="true">
      <h2>{stage === 'loading-solar' ? 'Loading hourly solar data…' : stage === 'calculating' ? 'Calculating your household estimate…' : 'Preparing the analysis…'}</h2>
      {stage === 'loading-solar' && <p>The first weather request for a location can take about a minute.</p>}
    </section>
  }
  const [title, description] = state.code ? issueMessages[state.code] : state.status === 'error'
    ? issueMessages['calculation-failed'] : ['Analysis unavailable', 'The model returned no results for these inputs. You can review your answers or try again.']
  return <section className="analysis-panel analysis-state" role="alert">
    <h2>{title}</h2>
    <p>{description}</p>
    {state.code === 'missing-input'
      ? <button type="button" className="button button-primary" onClick={onReview}>Review my inputs</button>
      : <button type="button" className="button button-primary" onClick={onRetry}>Try again</button>}
  </section>
}

export function AnalysisView({ values, state, onReview, onStartNew, onRetry }: ResultsPageProps) {
  const confirmNew = useRef<HTMLDialogElement>(null)
  return (
    <main className="results-page wrap">
      <header className="analysis-header">
        <div>
          <p className="eyebrow"><span className="eyebrow-rule" />Solar Calculator</p>
          <h1>Solar investment analysis</h1>
          <p>Review the bill, the installation cost and the time it takes to earn that cost back.</p>
        </div>
        <div className="analysis-actions">
          <button className="button button-secondary" onClick={onReview} type="button"><PencilLine size={16} aria-hidden="true" />Review my inputs</button>
          <button className="analysis-new" onClick={() => confirmNew.current?.showModal()} type="button"><Plus size={17} aria-hidden="true" />New analysis</button>
        </div>
      </header>

      {state.status === 'ready' ? (
        <div className="analysis-body">
          {state.analysis.source === 'demo' ? (
            <aside className="analysis-notice">
              <Info size={21} aria-hidden="true" />
              <div><strong>{DEMO_LABEL}</strong><p>The savings and charts use a sample installation. Your own entries appear separately for comparison.</p></div>
            </aside>
          ) : (
            <aside className="analysis-engine"><Info size={19} aria-hidden="true" /><p><strong>Engine-calculated estimates.</strong> Actual savings depend on household usage, system performance and billing rules.</p></aside>
          )}
          {state.analysis.warnings.length > 0 && (
            <aside className="analysis-notice"><TriangleAlert size={20} aria-hidden="true" />
              <div><strong>Model inputs to verify</strong><ul>{state.analysis.warnings.map((item, i) => <li key={i}>{item}</li>)}</ul></div>
            </aside>
          )}
          <FinancialMetrics analysis={state.analysis} />
          <HouseholdSummary values={values} />
          <PaybackProjection analysis={state.analysis} />
          <div className="analysis-split">
            <BillComparisonChart analysis={state.analysis} />
            <EnergyBreakdown analysis={state.analysis} />
          </div>
          <InstallerClaims analysis={state.analysis} values={values} onReview={onReview} />
          <CalculationTransparency analysis={state.analysis} values={values} />
          <BeforeYouDecide />
          <p><a className="button button-secondary" href="#quote-checker">Review my quotation</a></p>
        </div>
      ) : (
        <AnalysisPending state={state} onReview={onReview} onRetry={onRetry} />
      )}

      <dialog className="analysis-reset" ref={confirmNew} aria-labelledby="reset-title" aria-describedby="reset-description">
        <h2 id="reset-title">Start a new analysis?</h2>
        <p id="reset-description">This clears your calculator answers from this tab so you can enter another quotation.</p>
        <div className="analysis-actions">
          <button type="button" className="button button-secondary" onClick={() => confirmNew.current?.close()}>Keep this analysis</button>
          <button type="button" className="button button-primary" onClick={() => { confirmNew.current?.close(); onStartNew() }}>Clear and start again</button>
        </div>
      </dialog>
    </main>
  )
}

export default AnalysisView
