import { Bar, BarChart, CartesianGrid, ResponsiveContainer, XAxis, YAxis } from 'recharts'

interface BillComparisonProps {
  beforeMyr: number
  afterMyr: number
  disclosure: string
}

export default function BillComparisonChart({ beforeMyr, afterMyr, disclosure }: BillComparisonProps) {
  const bills = [
    { period: 'Before solar', amount: beforeMyr, fill: '#799289' },
    { period: 'After solar', amount: afterMyr, fill: '#174d3d' },
  ]

  return (
    <figure className="results-comparison">
      <figcaption>
        <h2>Monthly bill before and after solar</h2>
        <p className="results-disclosure">{disclosure}</p>
      </figcaption>
      <div className="results-comparison-body">
        <div className="results-plot" aria-hidden="true">
          <ResponsiveContainer width="100%" height={176} initialDimension={{ width: 400, height: 176 }}>
            <BarChart data={bills} layout="vertical" accessibilityLayer={false} margin={{ top: 4, right: 12, bottom: 0, left: 0 }}>
              <CartesianGrid horizontal={false} stroke="#dce4df" strokeDasharray="3 4" />
              <XAxis type="number" tickLine={false} axisLine={false} tick={{ fill: '#52665c', fontSize: 12 }} tickCount={4} />
              <YAxis dataKey="period" type="category" width={80} tickLine={false} axisLine={false} tick={{ fill: '#324e40', fontSize: 13 }} />
              <Bar dataKey="amount" radius={[0, 4, 4, 0]} barSize={28} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <dl className="results-bill-amounts">
          {bills.map(bill => (
            <div key={bill.period}>
              <dt>{bill.period}</dt>
              <dd>RM {bill.amount.toLocaleString('en-MY')}</dd>
            </div>
          ))}
        </dl>
      </div>
    </figure>
  )
}
