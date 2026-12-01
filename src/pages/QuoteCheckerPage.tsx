import { Calculator, FileSearch } from 'lucide-react'

export default function QuoteCheckerPage() {
  return (
    <main className="wrap quote-page">
      <section className="quote-panel" aria-labelledby="quote-title">
        <span className="quote-icon"><FileSearch size={30} aria-hidden="true" /></span>
        <p className="eyebrow">In development</p>
        <h1 id="quote-title">Quote Checker</h1>
        <p>Document review is in development. For now, use the Solar Calculator to enter your quotation by hand and explore an illustrative comparison.</p>
        <a className="button button-primary" href="#calculator"><Calculator size={18} aria-hidden="true" />Open Solar Calculator</a>
      </section>
    </main>
  )
}
