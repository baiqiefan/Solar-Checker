import { Calculator, ChartNoAxesColumnIncreasing, FileCheck2, Leaf, ReceiptText, Sun } from 'lucide-react'

const steps = [
  { icon: ReceiptText, title: 'Start with your bill', body: 'Find the monthly amount on a recent TNB bill. If you have it, add your electricity use in kWh too.' },
  { icon: FileCheck2, title: 'Add your solar quote', body: 'Enter the quoted system size and installation price, along with any savings your installer has promised.' },
  { icon: ChartNoAxesColumnIncreasing, title: 'Explore the results', body: 'See how to compare a bill before and after solar and read a payback estimate. The current preview uses demo figures.' },
]

export default function HomePage() {
  return (
    <main className="home-page">
      <section className="wrap home-hero" aria-labelledby="hero-title">
        <div className="hero-copy">
          <p className="eyebrow hero-eyebrow"><Sun size={17} aria-hidden="true" /> Solar for Malaysian homes</p>
          <h1 id="hero-title">Know Your Real <span>Solar Savings.</span></h1>
          <p className="hero-lead">Put your solar quotation next to your electricity bill. Explore what rooftop solar could save your household and how long it could take to pay back.</p>
          <div className="hero-actions">
            <a className="button button-primary" href="#calculator"><Calculator size={18} aria-hidden="true" />Check My Solar Savings</a>
            <a className="button button-secondary" href="#quote-checker"><FileCheck2 size={18} aria-hidden="true" />Review My Solar Quote</a>
          </div>
        </div>
        <div className="hero-photo">
          <img src={import.meta.env.BASE_URL + 'solar-rooftop.webp'} width="1440" height="960" fetchPriority="high"
            alt="Solar panels on a terracotta roof surrounded by tropical trees." />
        </div>
      </section>
      <section id="how-it-works" tabIndex={-1} className="how-section" aria-labelledby="how-title">
        <div className="wrap">
          <div className="how-heading">
            <div>
              <p className="eyebrow"><span className="eyebrow-rule" />How It Works</p>
              <h2 id="how-title">From quotation to clarity.</h2>
            </div>
            <p>Three steps, starting with the numbers you already have.</p>
          </div>
          <ol className="how-steps">
            {steps.map(({ icon: Icon, title, body }, index) => (
              <li key={title}>
                <div className="step-lead">
                  <span className="step-icon"><Icon size={23} strokeWidth={1.7} aria-hidden="true" /></span>
                  <span className="step-line" />
                  <span className="step-count" aria-hidden="true">0{index + 1}</span>
                </div>
                <h3>{title}</h3>
                <p>{body}</p>
              </li>
            ))}
          </ol>
          <aside className="independent-note">
            <Leaf size={22} aria-hidden="true" />
            <p><strong>Independent by design.</strong> Solar-Checker is independent of installers. Estimates are for planning. Actual savings depend on your home, usage and installation.</p>
          </aside>
        </div>
      </section>
    </main>
  )
}
