import { useEffect, useRef, useState } from 'react'
import { Info, PencilLine, Plus, TriangleAlert } from 'lucide-react'
import BillComparisonChart from '../charts/BillComparisonChart'
import EnergyBreakdown from '../charts/EnergyBreakdown'
import PaybackProjection from '../charts/PaybackProjection'
import { BeforeYouDecide, CalculationTransparency, HouseholdSummary, InstallerClaims } from '../components/AnalysisDetails'
import FinancialMetrics from '../components/FinancialMetrics'
import { requestAnalysis, type AnalysisState } from '../lib/analysisRequest'
import type { CalculatorFormValues } from '../lib/calculatorForm'
import { loadAnalysis } from '../lib/mockSolarAdapter'
import { DEMO_LABEL, type AnalysisProvider } from '../lib/solarAnalysis'
import './results.css'

interface ResultsPageProps {
  values: CalculatorFormValues
  onReview: () => void
  onStartNew: () => void
  provider?: AnalysisProvider
}

interface AnalysisViewProps extends Omit<ResultsPageProps, 'provider'> {
  state: AnalysisState
  onRetry: () => void
}

export function AnalysisView({ values, state, onReview, onStartNew, onRetry }: AnalysisViewProps) {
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
        </div>
      ) : (
        <section className="analysis-panel analysis-state" role={state.status === 'error' ? 'alert' : 'status'}>
          {state.status === 'loading' ? <h2>Preparing the analysis…</h2> : <>
            <h2>{state.status === 'error' ? 'The analysis could not be completed' : 'Analysis unavailable'}</h2>
            <p>{state.status === 'error' ? 'Your entries are still here. Try again or review your inputs.' : 'The model returned no results for these inputs. You can review your answers or try again.'}</p>
            <button type="button" className="button button-primary" onClick={onRetry}>Try again</button>
          </>}
        </section>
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

export default function ResultsPage({ values, provider = loadAnalysis, ...actions }: ResultsPageProps) {
  const [state, setState] = useState<AnalysisState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let current = true
    setState({ status: 'loading' })
    void requestAnalysis(provider, values).then(next => { if (current) setState(next) })
    return () => { current = false }
  }, [provider, values, attempt])

  return <AnalysisView values={values} state={state} {...actions} onRetry={() => setAttempt(n => n + 1)} />
}
