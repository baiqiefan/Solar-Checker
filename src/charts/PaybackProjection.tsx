import { useState } from 'react'
import { CartesianGrid, Line, LineChart, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { DEMO_LABEL, formatMoney, formatNumber, formatPayback, type SolarAnalysis } from '../lib/solarAnalysis'
import './analysisCharts.css'

const compactNumber = new Intl.NumberFormat('en-MY', { notation: 'compact', maximumFractionDigits: 1 })

export default function PaybackProjection({ analysis }: { analysis: SolarAnalysis }) {
  const points = analysis.projection
  const last = points.at(-1)
  const hasValues = points.some(row => Number.isFinite(row.grossSavingsRm) || Number.isFinite(row.netCashFlowRm))
  const horizons = last && hasValues
    ? [...new Set([5, 10, 20, 25, last.year])].filter(year => year > 0 && points.some(row => row.year === year)).sort((a, b) => a - b)
    : []
  const [selected, setSelected] = useState<number | undefined>()
  const horizon = selected !== undefined && horizons.includes(selected) ? selected : horizons.at(-1)
  const visible = horizon === undefined ? [] : points.filter(row => row.year <= horizon)
  const endpoint = visible.at(-1)
  const paybackYear = analysis.payback.status === 'reached' ? analysis.payback.years : null
  const showMarker = paybackYear !== null && endpoint !== undefined && paybackYear >= visible[0].year && paybackYear <= endpoint.year

  const discounted = analysis.discountedPaybackYears
  const discountedLabel = discounted != null ? formatPayback({ status: 'reached', years: discounted })
    : discounted === null && analysis.npvRm != null ? formatPayback({ status: 'not-reached' }) : 'Unavailable'

  return (
    <figure className="analysis-panel analysis-chart projection-panel" aria-labelledby="projection-heading">
      <figcaption className="projection-heading">
        <div>
          <h2 id="projection-heading">Investment payback projection</h2>
          <p>Gross savings add up the modeled electricity bill savings. Net cash flow includes the upfront investment and modeled replacement costs.</p>
        </div>
        {horizons.length > 0 && (
          <fieldset className="projection-controls">
            <legend>Time horizon</legend>
            {horizons.map(year => (
              <button type="button" key={year} aria-pressed={year === horizon} aria-label={year + ' years'}
                onClick={() => setSelected(year)}>{year} yr</button>
            ))}
          </fieldset>
        )}
      </figcaption>
      {endpoint && horizon !== undefined ? (
        <>
          <div className="projection-series">
            <span><i className="gross-line" aria-hidden="true" />Gross cumulative savings</span>
            <span><i className="net-line" aria-hidden="true" />Cumulative net cash flow</span>
          </div>
          <div className="projection-axis-unit">RM</div>
          <ResponsiveContainer width="100%" height={216} initialDimension={{ width: 320, height: 216 }}>
            <LineChart data={visible} accessibilityLayer title={'Investment projection over ' + horizon + ' years, in RM'}
              margin={{ top: 10, right: 20, left: 0, bottom: 4 }}>
              <CartesianGrid vertical={false} stroke="#dbe4dc" strokeDasharray="3 5" />
              <XAxis type="number" dataKey="year" domain={['dataMin', 'dataMax']} allowDecimals={false}
                tickCount={6} tickFormatter={year => 'Yr ' + year} tickLine={false} axisLine={false}
                tick={{ fill: '#53665b', fontSize: 12 }} minTickGap={12} />
              <YAxis type="number" domain={['auto', 'auto']} width={43} tickCount={5} tickFormatter={value => compactNumber.format(value)}
                tickLine={false} axisLine={false} tick={{ fill: '#53665b', fontSize: 12 }} />
              <ReferenceLine y={0} stroke="#91a69a" ifOverflow="extendDomain" />
              {showMarker && <ReferenceLine x={paybackYear} stroke="#8e702d" strokeDasharray="3 4" />}
              {showMarker && <ReferenceDot x={paybackYear} y={0} r={5} fill="#e8c763" stroke="#674a16" strokeWidth={2} />}
              <Tooltip isAnimationActive={false} labelFormatter={year => 'Year ' + year}
                formatter={value => formatMoney(typeof value === 'number' ? value : null)} />
              <Line dataKey="grossSavingsRm" name="Gross savings" stroke="#5c7c69" strokeWidth={2.5} strokeDasharray="6 4"
                dot={visible.length < 12} connectNulls={false} isAnimationActive={false} />
              <Line dataKey="netCashFlowRm" name="Net cash flow" stroke="#165842" strokeWidth={3}
                dot={visible.length < 12} connectNulls={false} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
          <dl className="projection-values" aria-live="polite">
            <div><dt>Modeled upfront investment</dt><dd>{formatMoney(analysis.initialCostRm)}</dd></div>
            <div><dt>Gross savings at year {horizon}</dt><dd>{formatMoney(endpoint.grossSavingsRm)}</dd></div>
            <div><dt>Net cash flow at year {horizon}</dt><dd>{formatMoney(endpoint.netCashFlowRm)}</dd></div>
          </dl>
        </>
      ) : <>
        <p className="analysis-chart-empty">Year-by-year cash flow is unavailable for this analysis.</p>
        <dl className="projection-values">
          <div><dt>Modeled upfront investment</dt><dd>{formatMoney(analysis.initialCostRm)}</dd></div>
        </dl>
      </>}
      <p className="projection-payback">
        {analysis.payback.status === 'reached' && paybackYear !== null
          ? 'Estimated break-even in year ' + formatNumber(paybackYear) + (horizon !== undefined && paybackYear > horizon ? ', beyond this chart horizon.' : '.')
          : analysis.payback.status === 'not-reached' ? formatPayback(analysis.payback) : 'Break-even estimate unavailable.'}
      </p>
      {analysis.source === 'engine' && (
        <div className="projection-finance">
          <h3>{analysis.modeledYears ? 'Full ' + analysis.modeledYears + '-year financial analysis' : 'Full financial analysis'}</h3>
          <dl className="projection-values">
            <div><dt>Net present value</dt><dd>{formatMoney(analysis.npvRm ?? null)}</dd></div>
            <div><dt>Internal rate of return</dt><dd>{analysis.irrPct != null && Number.isFinite(analysis.irrPct) ? formatNumber(analysis.irrPct) + '%' : 'Unavailable'}</dd></div>
            <div><dt>Discounted payback</dt><dd>{discountedLabel}</dd></div>
          </dl>
          <p>At the quoted price per kWp, the tested system size with the highest modeled net present value is {analysis.bestSizeKwp != null
            ? <strong>{formatNumber(analysis.bestSizeKwp)} kWp</strong> : 'unavailable'}. The size comparison uses the middle household usage scenario.</p>
        </div>
      )}
      <div className="projection-limits">
        {analysis.limitations.length > 0 ? analysis.limitations.map((text, index) => <p key={index}>{text}</p>)
          : <p>Coverage of maintenance, degradation, financing and tariff changes has not been supplied.</p>}
      </div>
      {analysis.source === 'demo' && <p className="analysis-disclosure">{DEMO_LABEL}</p>}
    </figure>
  )
}
