import { ClipboardPenLine, FileSearch } from 'lucide-react'
import QuoteUpload from '../components/QuoteUpload'
import './quoteWorkflow.css'

export default function QuoteCheckerPage({ hasDraft = false, hasReport = false }: { hasDraft?: boolean; hasReport?: boolean }) {
  return (
    <main className="wrap quotation-workflow">
      <header className="quotation-heading">
        <p className="eyebrow"><span className="eyebrow-rule" />Quote Checker</p>
        <h1 id="quote-title">Check Your Solar Quote Before You Commit.</h1>
        <p>See what the price covers, check the installer’s figures and get questions to ask before you sign.</p>
      </header>
      <div className="quote-entry-options">
        <section className="manual-option">
          <span className="entry-icon"><ClipboardPenLine size={25} aria-hidden="true" /></span>
          <h2>Enter your quote manually</h2>
          <p>Start with the installer’s name, total price and system size. Add any details you have for a more complete review.</p>
          <div className="quotation-actions">
            <a className="button button-primary" href="#quote-entry">{hasDraft ? 'Continue manual entry' : 'Enter quote manually'}</a>
            {hasReport && <a className="button button-secondary" href="#quote-report">Open saved review</a>}
          </div>
        </section>
        <QuoteUpload />
      </div>
      <p className="quote-privacy"><FileSearch size={18} aria-hidden="true" /> Manual reviews work without a Solar Calculator result. You can print the report or save it as a PDF.</p>
    </main>
  )
}
