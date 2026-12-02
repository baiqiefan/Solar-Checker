import { House, PencilLine } from 'lucide-react'
import QuoteForm from '../components/QuoteForm'
import type { CalculatorSession } from '../lib/calculatorSession'
import type { QuoteSession } from '../lib/quoteSession'
import { hasQuoteDraft } from '../lib/quoteSession'
import type { QuoteValues } from '../lib/quoteForm'
import './quoteWorkflow.css'

interface Props {
  quote: QuoteSession
  calculator: CalculatorSession
  onChange: (values: QuoteValues) => void
  onSubmit: () => void
  onReuse: () => void
  onEditHousehold: () => void
  onClear: () => void
}

export default function QuoteEntryPage({quote, calculator, onChange, onSubmit, onReuse, onEditHousehold, onClear}: Props) {
  return (
    <main className="wrap quotation-workflow quotation-entry">
      <header className="quotation-heading">
        <p className="eyebrow"><span className="eyebrow-rule" />Quote Checker</p>
        <h1>Enter your quotation</h1>
        <p>Copy the details from your installer’s quotation. Leave optional fields blank if the document doesn’t mention them.</p>
      </header>
      {(quote.household || calculator.submitted) && <section className="quotation-link-panel">
        <House size={21} aria-hidden="true" />
        <div>
          <h2>{quote.household ? 'Linked household' : 'Use your Solar Calculator details'}</h2>
          {quote.household ? <>
            <p>{quote.household.location} · RM {quote.household.monthlyBillMyr} monthly bill · {quote.household.daytimeUsage} daytime use</p>
            <button type="button" onClick={onEditHousehold}>Review or edit household details</button>
          </> : <>
            <p>Reuse your household details and fill any empty system price, capacity and savings claims from your completed calculator.</p>
            <button type="button" onClick={onReuse}>Use calculator details</button>
          </>}
        </div>
      </section>}
      <QuoteForm values={quote.values} onChange={onChange} onSubmit={onSubmit} />
      <div className="quotation-draft-footer">
        <p><PencilLine size={16} aria-hidden="true" /> Manual entries stay in this browser tab.</p>
        {hasQuoteDraft(quote) && <button type="button" onClick={onClear}>Clear quotation</button>}
      </div>
    </main>
  )
}
