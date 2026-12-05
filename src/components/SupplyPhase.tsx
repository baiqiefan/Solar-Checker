import { useI18n } from '../lib/i18n'
import type { CalculatorFormValues } from '../lib/calculatorForm'
import { CalculatorField } from './CalculatorField'

export default function SupplyPhase({ values, error, onChange }: {
  values: CalculatorFormValues; error?: string; onChange: (v: CalculatorFormValues) => void
}) {
  const { t } = useI18n()
  const assumed = values.provenance?.phaseAssumed
  const unsure = values.phase === 'unknown' || assumed
  function set(phase: CalculatorFormValues['phase'], phaseAssumed = false) {
    onChange({ ...values, phase, provenance: { ...values.provenance, phaseAssumed } })
  }
  return <div className="calc-full-width supply-help">
    <CalculatorField name="phase" label="Electricity supply" help="Supply phase affects the model’s inverter capacity checks." error={error}>
      <select id="phase" name="phase" value={assumed ? 'unknown' : values.phase} required aria-invalid={!!error}
        aria-describedby={'phase-guide' + (error ? ' phase-error' : '')} onChange={e => set(e.target.value as CalculatorFormValues['phase'])}>
        <option value="">{t('Choose an option')}</option>
        <option value="single">{t('Single-phase')}</option><option value="three">{t('Three-phase')}</option>
        <option value="unknown">{t('Not sure')}</option>
      </select>
    </CalculatorField>
    <p id="phase-guide">{t('Single-phase supply uses one AC phase. Three-phase uses three. Look for 1P / 1Φ or 3P / 3Φ on the outside meter label, or ask TNB or your installer. Leave the meter cover closed.')}</p>
    {unsure && <fieldset className="phase-assumptions"><legend>{t('Choose an assumption to run a scenario, or confirm your actual supply above.')}</legend>
      {(['single', 'three'] as const).map(phase => <label key={phase}>
        <input type="radio" name="phase-assumption" value={phase} checked={!!assumed && values.phase === phase} onChange={() => set(phase, true)} />
        {t(phase === 'single' ? 'Assume single-phase' : 'Assume three-phase')}
      </label>)}
    </fieldset>}
  </div>
}
