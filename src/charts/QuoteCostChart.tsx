import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { QuoteReview } from '../lib/quoteReview'
import { formatMoney, formatNumber } from '../lib/solarAnalysis'

export default function QuoteCostChart({ costs }: { costs: QuoteReview['costs'] }) {
  const supplied = costs.items.filter(item => item.amount !== null)
  return (
    <section className="qr-section" aria-labelledby="quote-cost-heading">
      <h2 id="quote-cost-heading">Installation cost breakdown</h2>
      {supplied.length ? <>
        <p className="qr-description">Amounts entered from the quotation. A blank line item has no known price.</p>
        <div className="qr-cost-layout">
          <div className="qr-cost-plot" aria-hidden="true">
            <ResponsiveContainer width="100%" height={Math.max(110, supplied.length * 38 + 32)} initialDimension={{ width: 320, height: 185 }}>
              <BarChart data={supplied} layout="vertical" margin={{ top: 5, right: 16, bottom: 0, left: 0 }} accessibilityLayer={false}>
                <CartesianGrid horizontal={false} stroke="#dce5dd" strokeDasharray="3 5" />
                <XAxis type="number" tickFormatter={n => formatNumber(n)} tickCount={4} tickLine={false} axisLine={false} tick={{ fontSize: 12 }} />
                <YAxis type="category" dataKey="label" width={99} tickLine={false} axisLine={false} tick={{ fontSize: 12 }} />
                <Tooltip isAnimationActive={false} cursor={{ fill: '#eff4ef' }} formatter={value => formatMoney(typeof value === 'number' ? value : null)} />
                <Bar dataKey="amount" name="Quoted cost" fill="#32664f" barSize={15} radius={[0, 3, 3, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <table className="qr-cost-table" aria-label="Quoted itemized costs in Malaysian ringgit">
            <thead><tr><th scope="col">Cost item</th><th scope="col">Quoted amount</th></tr></thead>
            <tbody>{costs.items.map(item => <tr key={item.label}><th scope="row">{item.label}</th><td>{item.amount === null ? 'Not itemized' : formatMoney(item.amount)}</td></tr>)}</tbody>
            <tfoot>
              <tr><th scope="row">Sum of entered items</th><td>{formatMoney(costs.itemized)}</td></tr>
              <tr><th scope="row">Quoted total</th><td>{formatMoney(costs.total)}</td></tr>
            </tfoot>
          </table>
        </div>
        {costs.remainder !== null && <p className="qr-cost-note">
          {costs.remainder > 0 ? formatMoney(costs.remainder) + ' of the quoted total is unallocated.'
            : costs.remainder < 0 ? 'The entered items exceed the quoted total by ' + formatMoney(Math.abs(costs.remainder)) + '.'
            : 'The entered amounts add up to the quoted total.'}
          {!costs.complete && ' The itemization is incomplete.'}
        </p>}
      </> : <p className="qr-description">The quoted total is <strong>{formatMoney(costs.total)}</strong>. No itemized costs were provided. Ask for a breakdown of equipment, labour and other charges.</p>}
    </section>
  )
}
