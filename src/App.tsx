import { lazy, Suspense, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import SiteHeader from './components/SiteHeader'
import CalculatorPage from './pages/CalculatorPage'
import HomePage from './pages/HomePage'
import QuoteCheckerPage from './pages/QuoteCheckerPage'
import { createCalculatorSession, readCalculatorSession, saveCalculatorSession } from './lib/calculatorSession'

const ResultsPage = lazy(() => import('./pages/ResultsPage'))

function subscribeToRoute(onChange: () => void) {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

function currentRoute() {
  return window.location.hash || '#home'
}

export default function App() {
  const route = useSyncExternalStore(subscribeToRoute, currentRoute, () => '#home')
  const [session, setSession] = useState(readCalculatorSession)
  const previousRoute = useRef(route)

  useEffect(() => saveCalculatorSession(session), [session])
  useEffect(() => {
    if (route === '#results' && !session.submitted) {
      window.location.replace('#calculator')
      return
    }
    const changed = previousRoute.current !== route
    previousRoute.current = route
    if (route === '#how-it-works') {
      const section = document.getElementById('how-it-works')
      section?.focus({ preventScroll: true })
      section?.scrollIntoView()
    } else if (changed) {
      const content = document.getElementById('page-content')
      content?.focus({ preventScroll: true })
      window.scrollTo(0, 0)
    }
  }, [route, session.submitted])

  let page
  if (route === '#calculator' || (route === '#results' && !session.submitted)) {
    page = <CalculatorPage values={session.values} step={session.step}
      onChange={values => setSession(current => ({ ...current, values, submitted: false }))}
      onStepChange={step => setSession(current => ({ ...current, step }))}
      onCalculate={() => {
        setSession(current => ({ ...current, submitted: true }))
        window.location.hash = 'results'
      }} />
  } else if (route === '#results') {
    page = (
      <Suspense fallback={<main className="wrap route-loading" role="status">Loading results…</main>}>
        <ResultsPage values={session.values} onReview={() => {
          setSession(current => ({ ...current, step: 4 }))
          window.location.hash = 'calculator'
        }} onStartNew={() => {
          setSession(createCalculatorSession())
          window.location.hash = 'calculator'
        }} />
      </Suspense>
    )
  } else if (route === '#quote-checker') {
    page = <QuoteCheckerPage />
  } else {
    page = <HomePage />
  }

  return (
    <>
      <a className="skip-link" href="#page-content" onClick={event => {
        event.preventDefault()
        document.getElementById('page-content')?.focus()
      }}>Skip to content</a>
      <SiteHeader key={route} route={route} />
      <div id="page-content" tabIndex={-1}>{page}</div>
      <footer className="site-footer"><div className="wrap">
        <span>Solar-Checker</span><span>Household solar planning for Malaysia</span>
      </div></footer>
    </>
  )
}
