import { useI18n } from '../lib/i18n'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { QuoteReview } from '../lib/quoteReview'
import { formatMoney, formatNumber } from '../lib/solarAnalysis'

export default function QuoteCostChart({ costs }: { costs: QuoteReview['costs'] }) {
  const { t } = useI18n()
  const supplied = costs.items.filter(item => item.amount !== null).map(item => ({ ...item, label: t(item.label) }))
  return (
    <section className="qr-section" aria-labelledby="quote-cost-heading">
      <h2 id="quote-cost-heading">{t("Installation cost breakdown")}</h2>
      {supplied.length ? <>
        <p className="qr-description">{t("Amounts entered from the quotation. A blank line item has no known price.")}</p>
        <div className="qr-cost-layout">
          <div className="qr-cost-plot" aria-hidden="true">
            <ResponsiveContainer width="100%" height={Math.max(110, supplied.length * 38 + 32)} initialDimension={{ width: 320, height: 185 }}>
              <BarChart data={supplied} layout="vertical" margin={{ top: 5, right: 16, bottom: 0, left: 0 }} accessibilityLayer={false}>
                <CartesianGrid horizontal={false} stroke="#dce5dd" strokeDasharray="3 5" />
                <XAxis type="number" tickFormatter={n => formatNumber(n)} tickCount={4} tickLine={false} axisLine={false} tick={{ fontSize: 12 }} />
                <YAxis type="category" dataKey="label" width="auto" tickLine={false} axisLine={false} tick={{ fontSize: 12 }} />
                <Tooltip isAnimationActive={false} cursor={{ fill: 'var(--soft-surface, #eff4ef)' }} itemStyle={{ color: 'var(--forest)' }} formatter={value => formatMoney(typeof value === 'number' ? value : null)} />
                <Bar dataKey="amount" name={t("Quoted cost")} fill="var(--chart-strong, #32664f)" barSize={15} radius={[0, 3, 3, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <table className="qr-cost-table" aria-label={t("Quoted itemized costs in Malaysian ringgit")}>
            <thead><tr><th scope="col">{t("Cost item")}</th><th scope="col">{t("Quoted amount")}</th></tr></thead>
            <tbody>{costs.items.map(item => <tr key={item.label}><th scope="row">{t(item.label)}</th><td>{item.amount === null ? t('Not itemized') : formatMoney(item.amount)}</td></tr>)}</tbody>
            <tfoot>
              <tr><th scope="row">{t("Sum of entered items")}</th><td>{formatMoney(costs.itemized)}</td></tr>
              <tr><th scope="row">{t("Quoted total")}</th><td>{formatMoney(costs.total)}</td></tr>
            </tfoot>
          </table>
        </div>
        {costs.remainder !== null && <p className="qr-cost-note">
          {costs.remainder > 0 ? t('{amount} of the quoted total is unallocated.', { amount: formatMoney(costs.remainder) })
            : costs.remainder < 0 ? t('The entered items exceed the quoted total by {amount}.', { amount: formatMoney(Math.abs(costs.remainder)) })
            : t('The entered amounts add up to the quoted total.')}
          {!costs.complete && ' ' + t('The itemization is incomplete.')}
        </p>}
      </> : <p className="qr-description">{t('The quoted total is {amount}. No itemized costs were provided. Ask for a breakdown of equipment, labour and other charges.', { amount: formatMoney(costs.total) })}</p>}
    </section>
  )
}
