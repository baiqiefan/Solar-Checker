import { ArrowDownLeft, ArrowUpRight, House, Sun } from 'lucide-react'
import { DEMO_LABEL, formatNumber, type SolarAnalysis } from '../lib/solarAnalysis'
import { solarShares } from '../lib/energyDisplay'
import './analysisCharts.css'

function kwh(value: number | null) {
  return value !== null && Number.isFinite(value) && value >= 0 ? formatNumber(value) + ' kWh' : 'Unavailable'
}

export default function EnergyBreakdown({ analysis }: { analysis: SolarAnalysis }) {
  const { generationKwh, selfConsumedKwh, exportedKwh, importedKwh } = analysis.energy
  const split = solarShares(analysis.energy)
  const unbalanced = split === 'unbalanced'
  const shares = split && !unbalanced ? split : null
  const flows = [
    { title: 'Used at home', meaning: 'Solar electricity used directly by your household.', value: unbalanced ? null : selfConsumedKwh, Icon: House },
    { title: 'Exported to the grid', meaning: 'Extra solar electricity sent to the grid.', value: unbalanced ? null : exportedKwh, Icon: ArrowUpRight },
    { title: 'Imported from the grid', meaning: 'Electricity drawn from the grid to supply your home.', value: importedKwh, Icon: ArrowDownLeft },
  ]

  return (
    <figure className="analysis-panel analysis-chart energy-panel" aria-labelledby="energy-heading">
      <figcaption>
        <h2 id="energy-heading">Solar energy breakdown</h2>
        <p>Electricity generated, used and exchanged with the grid in year one.</p>
      </figcaption>
      <div className="energy-total">
        <span><Sun size={18} aria-hidden="true" />Total solar generation</span>
        <strong>{kwh(generationKwh)}</strong>
      </div>
      {shares && <>
        <div className="energy-split" aria-hidden="true">
          <span style={{ flexGrow: shares.homePct }} /><span style={{ flexGrow: shares.exportPct }} />
        </div>
        <p className="energy-shares">{shares.homePct}% used at home · {shares.exportPct}% exported</p>
      </>}
      {unbalanced && <p className="analysis-chart-empty">The reported generation and destinations do not balance. The solar split is unavailable.</p>}
      <dl className="energy-flows">
        {flows.map(({ title, meaning, value, Icon }) => (
          <div key={title}>
            <dt><Icon size={17} aria-hidden="true" /><span>{title}<small>{meaning}</small></span></dt>
            <dd>{kwh(value)}</dd>
          </div>
        ))}
      </dl>
      {analysis.source === 'demo' && <p className="analysis-disclosure">{DEMO_LABEL}</p>}
    </figure>
  )
}
