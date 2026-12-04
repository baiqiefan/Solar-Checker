import { Pencil } from 'lucide-react'
import type { ReactNode } from 'react'
import { months, usageOptions } from '../lib/calculatorForm'
import type { CalculatorFormValues } from '../lib/calculatorForm'

function ReviewGroup({ title, onEdit, children }: { title: string; onEdit: () => void; children: ReactNode }) {
  return (
    <section className="calc-review-group" aria-label={title}>
      <div className="calc-review-title">
        <h3>{title}</h3>
        <button type="button" onClick={onEdit} aria-label={`Edit ${title.toLowerCase()}`}>
          <Pencil size={14} aria-hidden="true" /> Edit
        </button>
      </div>
      <dl>{children}</dl>
    </section>
  )
}

function ReviewLine({ label, value, unit }: { label: string; value?: string; unit?: string }) {
  const text = value?.trim()
  return (
    <div className="calc-review-line">
      <dt>{label}</dt>
      <dd>{text ? (unit === 'RM' ? 'RM ' + text : [text, unit].filter(Boolean).join(' ')) : 'Not provided'}</dd>
    </div>
  )
}

export function CalculatorReview({ values, onEdit }: { values: CalculatorFormValues; onEdit: (step: number) => void }) {
  const usage = usageOptions.find((option) => option.value === values.daytimeUsage)
  return (
    <div className="calc-review">
      <ReviewGroup title="Household information" onEdit={() => onEdit(1)}>
        <ReviewLine label="Location" value={values.location} />
        <ReviewLine label="Monthly TNB bill" value={values.monthlyBillMyr} unit="RM" />
        <ReviewLine label="Approximate coordinates" value={values.latitude + '° N, ' + values.longitude + '° E'} />
        <div><dt>Monthly consumption</dt><dd><details><summary>View all twelve readings</summary><dl>{months.map((month, i) =>
          <ReviewLine key={month} label={month} value={values.monthlyKwh[i]} unit="kWh" />)}</dl></details></dd></div>
      </ReviewGroup>
      <ReviewGroup title="Electricity usage" onEdit={() => onEdit(2)}>
        <ReviewLine label="Daytime usage" value={usage?.title} />
        <ReviewLine label="Night air conditioning" value={values.airconNightHours} unit="hours" />
        <ReviewLine label="Supply" value={values.phase && (values.phase === 'single' ? 'Single-phase' : 'Three-phase')} />
      </ReviewGroup>
      <ReviewGroup title="Solar quotation" onEdit={() => onEdit(3)}>
        <ReviewLine label="Proposed capacity" value={values.quotedSystemSizeKwp} unit="kWp" />
        <ReviewLine label="Panel tilt" value={values.tiltDeg} unit="°" />
        <ReviewLine label="Compass bearing" value={values.azimuthDeg} unit="°" />
        <ReviewLine label="Inverter AC rating" value={values.inverterKwac} unit="kW AC" />
        <ReviewLine label="Rebate" value={values.includeRebate && (values.includeRebate === 'yes' ? 'Model the applicable rebate' : 'Exclude rebate')} />
        <ReviewLine label="Price before rebates" value={values.quotedPriceMyr} unit="RM" />
        <ReviewLine label="Claimed monthly savings" value={values.claimedMonthlySavingsMyr} unit="RM" />
        <ReviewLine label="Claimed payback" value={values.claimedPaybackYears} unit="years" />
      </ReviewGroup>
    </div>
  )
}
