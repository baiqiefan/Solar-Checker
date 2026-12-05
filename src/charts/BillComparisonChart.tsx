import { useI18n } from '../lib/i18n'
import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { DEMO_LABEL, formatMoney, type SolarAnalysis } from '../lib/solarAnalysis'
import './analysisCharts.css'

export default function BillComparisonChart({ analysis }: { analysis: SolarAnalysis }) {
  const { t } = useI18n()
  const bills = [
    { label: t('Before solar'), amount: analysis.monthlyBillBeforeRm, fill: '#70867b' },
    { label: t('After solar'), amount: analysis.monthlyBillAfterRm, fill: '#24614c' },
    { label: t('Savings'), amount: analysis.monthlySavingsRm, fill: '#b68b2f' },
  ]
  const available = bills.filter(row => Number.isFinite(row.amount))

  return (
    <figure className="analysis-panel analysis-chart" aria-labelledby="bill-comparison-heading">
      <figcaption>
        <h2 id="bill-comparison-heading">{t("Monthly electricity bill")}</h2>
        <p>{t("Average monthly amounts across the 12 modeled billing periods in year one, in RM.")}</p>
      </figcaption>
      {available.length > 0 ? (
        <div className="bill-plot">
          <ResponsiveContainer width="100%" height={170} initialDimension={{ width: 320, height: 170 }}>
            <BarChart data={available} layout="vertical" accessibilityLayer title={t("Monthly bill comparison in RM")}
              margin={{ top: 4, right: 12, bottom: 2, left: 0 }}>
              <CartesianGrid horizontal={false} stroke="#dbe4dc" strokeDasharray="3 5" />
              <XAxis type="number" tickLine={false} axisLine={false} tickCount={4}
                domain={[(min: number) => Math.min(0, min), (max: number) => Math.max(0, max)]}
                tick={{ fill: '#53665b', fontSize: 12 }} />
              <YAxis dataKey="label" type="category" width={102} tickLine={false} axisLine={false} tick={{ fill: '#344f40', fontSize: 13 }} />
              <ReferenceLine x={0} stroke="#b1c1b5" />
              <Tooltip cursor={{ fill: '#edf2ed' }} isAnimationActive={false}
                formatter={value => t(formatMoney(typeof value === 'number' ? value : null))} />
              <Bar dataKey="amount" name={t("Monthly amount")} radius={3} barSize={22} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : <p className="analysis-chart-empty">{t("Monthly bill estimates are unavailable for this analysis.")}</p>}
      <dl className="bill-values">
        {bills.map(row => <div key={row.label}><dt>{row.label}</dt><dd>{t(formatMoney(row.amount))}</dd></div>)}
      </dl>
      {analysis.source === 'demo' && <p className="analysis-disclosure">{t(DEMO_LABEL)}</p>}
    </figure>
  )
}
