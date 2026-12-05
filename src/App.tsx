import { lazy, Suspense, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { PreferencesProvider, useI18n } from './lib/i18n'
import { hasCalculatorInputs } from './lib/smartInputs'
import SiteHeader from './components/SiteHeader'
import HomePage from './pages/HomePage'
import QuoteCheckerPage from './pages/QuoteCheckerPage'
import { useCalculatorAnalysis } from './hooks/useCalculatorAnalysis'
import { createCalculatorSession, readCalculatorSession, saveCalculatorSession, type CalculatorSession } from './lib/calculatorSession'
import { calculatorForQuote, hasQuoteDraft, newQuoteSession, quoteEstimate, quoteMatch, readQuoteSession, reuseCalculator, saveQuoteSession } from './lib/quoteSession'
import { quoteNumber, validateQuote } from './lib/quoteForm'

const CalculatorPage = lazy(() => import('./pages/CalculatorPage'))
const QuoteEntryPage = lazy(() => import('./pages/QuoteEntryPage'))
const DocumentImport = lazy(() => import('./components/DocumentImport'))
const ResultsPage = lazy(() => import('./pages/ResultsPage'))
const QuoteReportPage = lazy(() => import('./pages/QuoteReportPage'))

function subscribeToRoute(onChange: () => void) {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

function currentRoute() {
  return window.location.hash || '#home'
}

export default function App() {
  const [sessionVersion, setSessionVersion] = useState(0)
  function clearTab() {
    saveCalculatorSession(createCalculatorSession())
    saveQuoteSession(newQuoteSession())
    window.location.hash = 'home'
    setSessionVersion(version => version + 1)
  }
  return <PreferencesProvider><Application key={sessionVersion} onClearTab={clearTab} /></PreferencesProvider>
}

function Application({ onClearTab }: { onClearTab: () => void }) {
  const { t } = useI18n()
  const [clearAll, setClearAll] = useState(false)
  const route = useSyncExternalStore(subscribeToRoute, currentRoute, () => '#home')
  const [session, setSession] = useState(readCalculatorSession)
  const [quote, setQuote] = useState(readQuoteSession)
  const [showExample, setShowExample] = useState(false)
  const clearDialog = useRef<HTMLDialogElement>(null)
  const previousRoute = useRef(route)
  const inQuoteCalculator = route === '#quote-calculator' && !!quote.calculatorDraft
  const calculator = inQuoteCalculator && quote.calculatorDraft ? quote.calculatorDraft : session
  const match = quoteMatch(quote, session)
  const needsAnalysis = route === '#results' || (route === '#quote-report' && quote.generated && match === 'matched')
  const analysis = useCalculatorAnalysis(session.submitted && needsAnalysis ? session.values : null)

  useEffect(() => saveCalculatorSession(session), [session])
  useEffect(() => saveQuoteSession(quote), [quote])
  useEffect(() => {
    if (route !== '#quote-report') setShowExample(false)
    if (route === '#results' && !session.submitted) {
      window.location.replace('#calculator')
      return
    }
    if ((route === '#quote-report' && !quote.generated) || (route === '#quote-calculator' && !quote.calculatorDraft)) {
      window.location.replace('#quote-entry')
      return
    }
    const changed = previousRoute.current !== route
    previousRoute.current = route
    if (route === '#how-it-works') {
      const section = document.getElementById('how-it-works')
      section?.focus({ preventScroll: true })
      section?.scrollIntoView()
    } else if (changed) {
      document.getElementById('page-content')?.focus({ preventScroll: true })
      window.scrollTo(0, 0)
    }
  }, [route, session.submitted, quote.generated, inQuoteCalculator])

  function openQuoteCalculator(editHousehold: boolean) {
    setQuote(current => ({ ...current, calculatorDraft: calculatorForQuote(current, editHousehold) }))
    window.location.hash = 'quote-calculator'
  }

  function updateCalculator(next: CalculatorSession) {
    if (inQuoteCalculator) setQuote(current => ({ ...current, calculatorDraft: next }))
    else setSession(next)
  }

  function finishCalculator() {
    const submitted = { ...calculator, submitted: true }
    setSession(submitted)
    if (route === '#quote-calculator') {
      setQuote(current => ({ ...reuseCalculator(current, submitted), generated: current.generated }))
      window.location.hash = quote.generated ? 'quote-report' : 'quote-entry'
    } else {
      window.location.hash = 'results'
    }
  }

  let page
  if (route === '#quote-import' || route === '#bill-import' || route === '#quote-bill-import') {
    const linked = route === '#quote-bill-import' && !!quote.calculatorDraft
    const backToCalculator = () => { window.location.hash = linked ? 'quote-calculator' : 'calculator' }
    page = <main className="wrap quotation-workflow quotation-entry" key={route}>
      <h1 className="import-page-heading">{t('Read a document')}</h1>
      {route === '#quote-import' ? <DocumentImport type="quote" current={quote.values}
        onConfirm={patch => {
          setQuote(current => ({ ...current, values: { ...current.values, ...patch },
            generated: false, household: null, calculatorDraft: null }))
          window.location.hash = 'quote-entry'
        }} onManual={() => { window.location.hash = 'quote-entry' }} />
      : <DocumentImport type="bill" current={(linked ? quote.calculatorDraft! : session).values}
        onConfirm={patch => {
          const apply = (current: CalculatorSession) => ({ values: { ...current.values, ...patch }, step: 1, submitted: false })
          if (linked) setQuote(current => current.calculatorDraft ? { ...current, calculatorDraft: apply(current.calculatorDraft) } : current)
          else setSession(apply)
          backToCalculator()
        }} onManual={backToCalculator} />}
    </main>
  } else if (route === '#calculator' || route === '#quote-calculator' || (route === '#results' && !session.submitted)) {
    const fromQuote = inQuoteCalculator
    page = <>
      {fromQuote && <div className="wrap quotation-return"><a href={quote.generated ? '#quote-report' : '#quote-entry'}>{t('Back to quotation')}</a></div>}
      <CalculatorPage key={route} values={calculator.values} step={calculator.step} fromQuote={fromQuote}
        onChange={(values, nextStep) => updateCalculator({ values, step: nextStep ?? calculator.step, submitted: false })}
        onStepChange={step => updateCalculator({ ...calculator, step })}
        onCalculate={finishCalculator} />
    </>
  } else if (route === '#results') {
    page = <ResultsPage values={session.values} state={analysis.state} onRetry={analysis.retry} onReview={() => {
      setSession(current => ({ ...current, step: 4 }))
      window.location.hash = 'calculator'
    }} onStartNew={() => {
      setSession(createCalculatorSession())
      window.location.hash = 'calculator'
    }} />
  } else if (route === '#quote-entry' || (route === '#quote-report' && !quote.generated)) {
    page = <QuoteEntryPage quote={quote} calculator={session}
      onChange={values => setQuote(current => ({ ...current, values, generated: false }))}
      onReuse={() => setQuote(current => reuseCalculator(current, session))}
      onEditHousehold={() => openQuoteCalculator(true)}
      onSubmit={() => {
        if (Object.keys(validateQuote(quote.values)).length) return
        setQuote(current => ({ ...current, generated: true }))
        window.location.hash = 'quote-report'
      }}
      onClear={() => { setClearAll(false); clearDialog.current?.showModal() }} />
  } else if (route === '#quote-report') {
    page = <QuoteReportPage values={quote.values} household={quote.household} exampleDerived={quote.exampleDerived} estimate={quoteEstimate(match, analysis.state, showExample)}
      monthlyBillRm={quote.household ? quoteNumber(quote.household.monthlyBillMyr) : null}
      demoAvailable={match === 'matched' && analysis.state.status === 'ready' && analysis.state.analysis.source === 'demo'}
      onRetry={analysis.retry} onToggleDemo={() => setShowExample(current => !current)}
      onEdit={() => { window.location.hash = 'quote-entry' }}
      onCalculate={() => openQuoteCalculator(false)}
      onClear={() => { setClearAll(false); clearDialog.current?.showModal() }} />
  } else if (route === '#quote-checker') {
    page = <QuoteCheckerPage hasDraft={hasQuoteDraft(quote)} hasReport={quote.generated} />
  } else {
    page = <HomePage resume={hasCalculatorInputs(session.values)} />
  }

  return (
    <>
      <a className="skip-link" href="#page-content" onClick={event => {
        event.preventDefault()
        document.getElementById('page-content')?.focus()
      }}>{t('Skip to content')}</a>
      <SiteHeader key={route} route={route} />
      <div id="page-content" tabIndex={-1}>
        <Suspense fallback={<main className="wrap route-loading" role="status">{t('Opening page…')}</main>}>{page}</Suspense>
      </div>
      <footer className="site-footer"><div className="wrap">
        <span>Solar-Checker</span><span>{t('Household solar planning for Malaysia')}</span>
        <button className="footer-clear" type="button" onClick={() => { setClearAll(true); clearDialog.current?.showModal() }}>
          {t('Clear household and quotation data')}
        </button>
      </div></footer>
      <dialog ref={clearDialog} className="quote-clear-dialog" aria-labelledby="clear-quote-title">
        <h2 id="clear-quote-title">{t(clearAll ? 'Clear all data in this tab?' : 'Clear this quotation?')}</h2>
        <p>{t(clearAll ? 'This clears the calculator, quotation, linked household and reports in this tab.' : 'This clears the manually entered quotation, its linked household details and this report from the tab.')}</p>
        <div className="quotation-actions">
          <button type="button" className="button button-secondary" onClick={() => clearDialog.current?.close()}>{t(clearAll ? 'Keep my data' : 'Keep quotation')}</button>
          <button type="button" className="button button-primary" onClick={() => {
            clearDialog.current?.close()
            if (clearAll) {
              onClearTab()
              return
            }
            setQuote(newQuoteSession())
            setShowExample(false)
            window.location.hash = 'quote-checker'
          }}>{t(clearAll ? 'Clear my data' : 'Clear and start again')}</button>
        </div>
      </dialog>
    </>
  )
}
