import { CalendarDays, Clock3, ReceiptText, Wallet, type LucideIcon } from 'lucide-react'
import { DEMO_LABEL, formatMoney, formatNumber, formatPayback, type SolarAnalysis } from '../lib/solarAnalysis'

interface MetricProps {
  title: string
  value: string
  detail: string
  icon: LucideIcon
  demo: boolean
  featured?: boolean
}

function MetricCard({ title, value, detail, icon: Icon, demo, featured = false }: MetricProps) {
  return (
    <article className={featured ? 'analysis-metric metric-featured' : 'analysis-metric'}>
      <div className="metric-heading"><Icon size={19} strokeWidth={1.8} aria-hidden="true" /><h3>{title}</h3></div>
      <p className={value.length > 20 ? 'metric-value metric-long' : 'metric-value'}>{value}</p>
      <p className="metric-detail">{detail}</p>
      {demo && <p className="analysis-disclosure">{DEMO_LABEL}</p>}
    </article>
  )
}

export default function FinancialMetrics({ analysis }: { analysis: SolarAnalysis }) {
  const demo = analysis.source === 'demo'
  const reduction = analysis.billReductionPct
  let monthlyDetail = 'Change from the bill before solar.'
  if (reduction !== null && Number.isFinite(reduction)) {
    monthlyDetail = reduction === 0 ? 'No change in the monthly bill.'
      : formatNumber(Math.abs(reduction)) + (reduction > 0 ? '% lower than the bill before solar.' : '% higher than the bill before solar.')
  }
  const range = analysis.annualSavingsRangeRm

  return (
    <section className="financial-section" aria-labelledby="financial-title">
      <h2 id="financial-title" className="analysis-section-title">Financial overview</h2>
      <div className="metrics-grid">
        <MetricCard title="Monthly electricity savings" icon={Wallet} value={formatMoney(analysis.monthlySavingsRm)}
          detail={monthlyDetail} demo={demo} featured />
        <MetricCard title="Annual electricity savings" icon={CalendarDays} value={formatMoney(analysis.annualSavingsRm)}
          detail={range ? 'Across modeled usage scenarios, ' + formatMoney(range.low) + ' to ' + formatMoney(range.high) + '.' : 'Estimated savings in the first year.'} demo={demo} />
        <MetricCard title="Monthly TNB bill after solar" icon={ReceiptText} value={formatMoney(analysis.monthlyBillAfterRm)}
          detail="Estimated average monthly payment." demo={demo} />
        <MetricCard title="Investment payback period" icon={Clock3} value={formatPayback(analysis.payback)}
          detail="Time to recover the installation cost." demo={demo} />
      </div>
    </section>
  )
}
