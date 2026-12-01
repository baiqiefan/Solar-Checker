import { CalendarDays, Clock3, PencilLine, ReceiptText, Wallet, type LucideIcon } from 'lucide-react'
import BillComparisonChart from '../charts/BillComparisonChart'
import type { SolarResults } from '../lib/mockSolarAdapter'
import './results.css'

interface ResultsPageProps {
  results: SolarResults
  onReview: () => void
}

interface ResultCardProps {
  label: string
  value: string
  disclosure: string
  icon: LucideIcon
}

function ResultCard({ label, value, disclosure, icon: Icon }: ResultCardProps) {
  return (
    <article className="results-card">
      <Icon className="results-card-icon" size={21} strokeWidth={1.8} aria-hidden="true" />
      <h2>{label}</h2>
      <p className="results-value">{value}</p>
      <p className="results-disclosure">{disclosure}</p>
    </article>
  )
}

export default function ResultsPage({ results, onReview }: ResultsPageProps) {
  const money = (amount: number) => `RM ${amount.toLocaleString('en-MY')}`
  return (
    <main className="results-page wrap">
      <header className="results-heading">
        <div>
          <p className="eyebrow">Solar Calculator</p>
          <h1>Solar savings overview</h1>
        </div>
        <button className="button button-secondary" onClick={onReview} type="button">
          <PencilLine size={17} aria-hidden="true" /> Review my inputs
        </button>
      </header>
      <aside className="results-notice">
        <strong>{results.disclosure}</strong>
        <p>{results.explanation}</p>
      </aside>
      <section className="results-cards" aria-label="Savings and payback estimates">
        <ResultCard icon={Wallet} label="Estimated monthly savings" value={money(results.monthlySavingsMyr)} disclosure={results.disclosure} />
        <ResultCard icon={CalendarDays} label="Estimated annual savings" value={money(results.annualSavingsMyr)} disclosure={results.disclosure} />
        <ResultCard icon={ReceiptText} label="Estimated monthly electricity bill after solar" value={money(results.monthlyBillAfterMyr)} disclosure={results.disclosure} />
        <ResultCard icon={Clock3} label="Estimated payback period" value={`${results.paybackYears.toLocaleString('en-MY')} years`} disclosure={results.disclosure} />
      </section>
      <BillComparisonChart beforeMyr={results.monthlyBillBeforeMyr} afterMyr={results.monthlyBillAfterMyr} disclosure={results.disclosure} />
    </main>
  )
}
