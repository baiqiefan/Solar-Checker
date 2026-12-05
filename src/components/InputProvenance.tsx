import { FlaskConical } from 'lucide-react'
import { useI18n } from '../lib/i18n'
import type { CalculatorFormValues } from '../lib/calculatorForm'
import { usageSummary } from '../lib/smartInputs'
import './smartInputs.css'

type HouseholdInputs = Pick<CalculatorFormValues, 'monthlyKwh' | 'provenance' | 'phase' | 'tiltDeg' | 'azimuthDeg'>

export function SyntheticNotice() {
  const { t } = useI18n()
  return <aside className="example-notice">
    <FlaskConical size={19} aria-hidden="true" /><div><strong>{t('Synthetic example household')}</strong>
      <p>{t('This scenario includes editable example inputs. No real household or installer quotation is represented.')}</p></div>
  </aside>
}

export function InputAssumptions({ values }: { values: HouseholdInputs }) {
  const { t } = useI18n()
  const { actual, estimated, synthetic } = usageSummary(values)
  const notes = values.provenance
  return <div className="input-assumptions">
    <p><strong>{t('Monthly input sources')}</strong> · {t('{actual} actual · {estimated} estimated', { actual, estimated })}
      {synthetic > 0 && <> · {t('{count} synthetic', { count: synthetic })}</>}</p>
    {estimated > 0 && <p>{t('Fewer actual bills make the annual estimate less reliable.')}</p>}
    {notes?.phaseAssumed && <p>{t('Assumed supply: {phase}. Confirm with TNB or your installer.', { phase: t(values.phase === 'single' ? 'Single-phase' : 'Three-phase') })}</p>}
    {notes?.tiltAssumed && <p>{t('Estimated panel tilt: {angle}°.', { angle: values.tiltDeg })}</p>}
    {notes?.bearingAssumed && <p>{t('Illustrative panel direction: {angle}° clockwise from north.', { angle: values.azimuthDeg })}</p>}
  </div>
}
