import type { KeyboardEvent } from 'react'
import { useI18n } from '../lib/i18n'
import { quoteNumber } from '../lib/quoteForm'
import type { CalculatorFormValues, FormErrors } from '../lib/calculatorForm'
import { AmountField } from './CalculatorField'

export const compassPoints = [
  ['North', 'N'], ['Northeast', 'NE'], ['East', 'E'], ['Southeast', 'SE'],
  ['South', 'S'], ['Southwest', 'SW'], ['West', 'W'], ['Northwest', 'NW'],
] as const

export function compassReading(text: string) {
  const angle = quoteNumber(text)
  if (angle === null || angle >= 360) return null
  return { angle, nearest: Math.round(angle / 45) % 8, exact: angle % 45 === 0 }
}

export function tiltReading(text: string) {
  const angle = quoteNumber(text)
  return angle !== null && angle <= 90 ? angle : null
}

interface Props { values: CalculatorFormValues; errors: FormErrors; onChange: (v: CalculatorFormValues) => void }

export function BearingSelector({ values, errors, onChange }: Props) {
  const { t, locale } = useI18n()
  const reading = compassReading(values.azimuthDeg)
  const set = (text: string, assumed = false) => onChange({ ...values, azimuthDeg: text,
    provenance: { ...values.provenance, bearingAssumed: assumed } })
  function arrow(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const offset = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]
    if (!offset) return
    event.preventDefault()
    const next = (index + offset + 8) % 8
    set(String(next * 45))
    event.currentTarget.parentElement?.querySelector<HTMLButtonElement>(`[data-point="${next}"]`)?.focus()
  }
  return <fieldset className="roof-control calc-full-width">
    <legend>{t('Panel orientation')}</legend>
    <p>{t('Face the way the panel surface points and read a compass. You can also ask your installer or check the roof plan.')}</p>
    <div className="roof-layout">
      <div className="compass" role="group" aria-label={t('Choose a compass direction')}>
        <svg viewBox="0 0 200 200" aria-hidden="true">
          <circle cx="100" cy="100" r="60" className="dial-ring" />
          {compassPoints.map((point, i) => <path key={point[1]} d="M100 42v7" transform={`rotate(${i * 45} 100 100)`} className="dial-tick" />)}
          {reading && <g transform={`rotate(${reading.angle} 100 100)`} data-bearing={reading.angle}>
            <path d="M100 48 L108 104 L100 100 L92 104Z" className="dial-arrow" />
            <circle cx="100" cy="100" r="5" className="dial-pivot" />
          </g>}
        </svg>
        {compassPoints.map(([name, short], index) => {
          const radians = index * Math.PI / 4
          return <button key={short} type="button" data-point={index} aria-label={t('{direction}, {angle} degrees', { direction: t(name), angle: index * 45 })}
            aria-pressed={!!reading?.exact && reading.nearest === index} onClick={() => set(String(index * 45))} onKeyDown={e => arrow(e, index)}
            style={{ left: (50 + Math.sin(radians) * 39) + '%', top: (50 - Math.cos(radians) * 39) + '%' }}>{t(short)}</button>
        })}
      </div>
      <div className="roof-fields">
        <AmountField name="azimuthDeg" label="Direction the panels face" unit="°" value={values.azimuthDeg} error={errors.azimuthDeg}
          help="Compass bearing: north 0°, east 90°, south 180°, west 270°." onChange={value => set(value)} />
        {reading && <p className="smart-status" role="status">{t(reading.exact ? '{angle}° · {direction}' : '{angle}° · nearest {direction}', {
          angle: reading.angle.toLocaleString(locale, { maximumFractionDigits: 12 }), direction: t(compassPoints[reading.nearest][0]),
        })}</p>}
        <button type="button" className="smart-link" aria-pressed={!!values.provenance?.bearingAssumed} onClick={() => set('180', true)}>
          {t('Use an illustrative south-facing direction (180°)')}</button>
      </div>
    </div>
  </fieldset>
}

export function TiltSelector({ values, errors, onChange }: Props) {
  const { t } = useI18n()
  const angle = tiltReading(values.tiltDeg)
  const set = (text: string, assumed = false) => onChange({ ...values, tiltDeg: text,
    provenance: { ...values.provenance, tiltAssumed: assumed } })
  return <fieldset className="roof-control calc-full-width">
    <legend>{t('Panel tilt')}</legend>
    <p>{t('Measure tilt up from a flat horizontal surface. Use the roof plan or the angle supplied by your installer.')}</p>
    <div className="roof-layout">
      <svg className="tilt-figure" viewBox="0 0 170 120" aria-hidden="true">
        <path d="M8 104H164" className="tilt-baseline" />
        {angle !== null && <g transform={`rotate(${-angle} 38 101)`} data-tilt={angle}>
          <rect x="38" y="94" width="89" height="7" rx="1.5" className="tilt-panel" />
          <path d="M59 95v5m22 -5v5m22 -5v5" className="tilt-cells" />
        </g>}
        <circle cx="38" cy="101" r="3.5" className="dial-pivot" />
      </svg>
      <div className="roof-fields">
        <AmountField name="tiltDeg" label="Panel tilt from horizontal" unit="°" value={values.tiltDeg} error={errors.tiltDeg}
          help="Use the planned panel angle. A flat panel is 0° and vertical is 90°." onChange={value => set(value)} />
        <label className="tilt-slider">{t('Adjust panel tilt')}
          <input type="range" min="0" max="90" step="any" value={angle ?? 0} aria-valuetext={angle === null ? t('No angle selected') : t('{angle} degrees', { angle })}
            onChange={e => set(String(Math.round(e.currentTarget.valueAsNumber * 10) / 10))} />
        </label>
        <div className="tilt-presets">{[0, 10, 15, 20, 30].map(preset =>
          <button type="button" key={preset} aria-pressed={angle === preset} onClick={() => set(String(preset))}>{preset}°</button>)}</div>
        <button type="button" className="smart-link" aria-pressed={!!values.provenance?.tiltAssumed} onClick={() => set('10', true)}>
          {t('Use an estimated tilt of 10°')}</button>
      </div>
    </div>
  </fieldset>
}
