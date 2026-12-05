import { Calculator, ChartNoAxesColumnIncreasing, FileCheck2, Leaf, ReceiptText, Sun } from 'lucide-react'

import { useI18n } from '../lib/i18n'

const steps = [
  { icon: ReceiptText, title: 'Start with your bill', body: 'Enter the monthly kWh readings you have. You can review an average for missing months.' },
  { icon: FileCheck2, title: 'Add your solar quote', body: 'Enter the quoted system size and installation price, along with any savings your installer has promised.' },
  { icon: ChartNoAxesColumnIncreasing, title: 'Explore the results', body: 'Compare modeled bills, expected savings and payback using your household’s electricity use and local solar data.' },
]

export default function HomePage({ resume = false }: { resume?: boolean }) {
  const { t } = useI18n()
  return (
    <main className="home-page">
      <section className="wrap home-hero" aria-labelledby="hero-title">
        <div className="hero-copy">
          <p className="eyebrow hero-eyebrow"><Sun size={17} aria-hidden="true" />{' '}{t('Solar for Malaysian homes')}</p>
          <h1 id="hero-title">{t('Know Your Real')}{' '}<span>{t('Solar Savings.')}</span></h1>
          <p className="hero-lead">{t('Put your solar quotation next to your electricity bill. Explore what rooftop solar could save your household and how long it could take to pay back.')}</p>
          <div className="hero-actions">
            <a className="button button-primary" href="#calculator"><Calculator size={18} aria-hidden="true" />{t(resume ? 'Continue Previous Analysis' : 'Check My Solar Savings')}</a>
            <a className="button button-secondary" href="#quote-checker"><FileCheck2 size={18} aria-hidden="true" />{t('Review My Solar Quote')}</a>
          </div>
        </div>
        <div className="hero-photo">
          <img src={import.meta.env.BASE_URL + 'solar-rooftop.webp'} width="1440" height="960" fetchPriority="high"
            alt={t('Solar panels on a terracotta roof surrounded by tropical trees.')} />
        </div>
      </section>
      <section id="how-it-works" tabIndex={-1} className="how-section" aria-labelledby="how-title">
        <div className="wrap">
          <div className="how-heading">
            <div>
              <p className="eyebrow"><span className="eyebrow-rule" />{t('How It Works')}</p>
              <h2 id="how-title">{t('From quotation to clarity.')}</h2>
            </div>
            <p>{t('Three steps, starting with the numbers you already have.')}</p>
          </div>
          <ol className="how-steps">
            {steps.map(({ icon: Icon, title, body }, index) => (
              <li key={title}>
                <div className="step-lead">
                  <span className="step-icon"><Icon size={23} strokeWidth={1.7} aria-hidden="true" /></span>
                  <span className="step-line" />
                  <span className="step-count" aria-hidden="true">0{index + 1}</span>
                </div>
                <h3>{t(title)}</h3>
                <p>{t(body)}</p>
              </li>
            ))}
          </ol>
          <aside className="independent-note">
            <Leaf size={22} aria-hidden="true" />
            <p><strong>{t('Independent by design.')}</strong>{' '}{t('Solar-Checker is independent of installers. Estimates are for planning. Actual savings depend on your home, usage and installation.')}</p>
          </aside>
        </div>
      </section>
    </main>
  )
}
