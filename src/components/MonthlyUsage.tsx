import { useState } from 'react'
import { months, type CalculatorFormValues, type FormErrors } from '../lib/calculatorForm'
import { useI18n } from '../lib/i18n'
import { changeMonth, fillMissingMonths, monthSource, sourceLabels, undoAverageFill, usageSummary } from '../lib/smartInputs'
import { quoteNumber } from '../lib/quoteForm'
import { AmountField } from './CalculatorField'
import InputConfirmation from './InputConfirmation'

export default function MonthlyUsage({ values, errors, onChange }: {
  values: CalculatorFormValues; errors: FormErrors; onChange: (v: CalculatorFormValues) => void
}) {
  const { t, locale } = useI18n()
  const [confirming, setConfirming] = useState(false)
  const summary = usageSummary(values)
  const average = summary.average?.toLocaleString(locale, { maximumFractionDigits: 2 })
  return <fieldset className="calc-full-width calc-months">
    <legend>{t('Electricity used in each month')}</legend>
    <p>{t('Enter the kWh from the bills you have. Leave unavailable months blank. A payment in RM does not give kWh.')}</p>
    {values.monthlyUsageKwh && <p>{t('Your earlier single reading was {value} kWh. Enter it under the corresponding month.', { value: values.monthlyUsageKwh })}</p>}
    <div className="usage-totals" aria-live="polite">
      <span>{t('{count}/12 complete', { count: summary.completed })}</span>
      <span>{t('{count} missing', { count: summary.missing })}</span>
      {summary.estimated > 0 && <span>{t('{actual} actual · {estimated} estimated', { actual: summary.actual, estimated: summary.estimated })}</span>}
      {summary.invalid > 0 && <span>{t('{count} invalid', { count: summary.invalid })}</span>}
      {average !== undefined && <span>{t('Average of {count} bill readings: {average} kWh', { count: summary.actual, average })}</span>}
    </div>
    <div className="calc-month-grid">{months.map((month, i) => {
      const source = monthSource(values, i)
      const valid = quoteNumber(values.monthlyKwh[i]) !== null
      const hint = 'source-month-' + i
      return <div key={month} className="month-entry" data-source={valid ? source : undefined}>
        <AmountField name={'month' + i} label={month} unit="kWh" describedBy={valid ? hint : undefined}
          help={t('Use the kWh consumption shown on your {month} bill.', { month: t(month) })}
          value={values.monthlyKwh[i]} error={errors[`month${i}`]} onChange={text => onChange(changeMonth(values, i, text))} />
        {valid && <small id={hint}>{t(sourceLabels[source])}</small>}
        {valid && source !== 'bill' && <button type="button" className="smart-link"
          aria-label={t('Mark {month} as a bill reading', { month: t(month) })}
          onClick={() => onChange(changeMonth(values, i, values.monthlyKwh[i], true))}>{t('Use as bill reading')}</button>}
      </div>
    })}</div>
    <div className="smart-actions">
      <button type="button" className="button button-secondary" disabled={summary.average === null || !summary.missing}
        onClick={() => setConfirming(true)}>{t('Fill Missing Months Using Average')}</button>
      {values.provenance?.monthSources?.includes('average') && <button type="button" className="smart-link"
        onClick={() => onChange(undoAverageFill(values))}>{t('Undo average fill')}</button>}
    </div>
    {(summary.missing > 0 || summary.estimated > 0) && <p>{t('Fewer actual bills make the annual estimate less reliable. Estimated months stay labelled until you confirm a bill reading.')}</p>}
    {confirming && <InputConfirmation title={t('Estimate the missing months?')}
      description={t('Fill {count} blank months with {average} kWh each, based on the bills entered. Existing entries will be kept.', { count: summary.missing, average: average ?? '—' })}
      confirmLabel={t('Fill blank months')} onCancel={() => setConfirming(false)}
      onConfirm={() => { onChange(fillMissingMonths(values)); setConfirming(false) }} />}
  </fieldset>
}
