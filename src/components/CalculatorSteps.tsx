import { useI18n } from '../lib/i18n'
import { AmountField, CalculatorField } from './CalculatorField'
import { locations, months, usageOptions } from '../lib/calculatorForm'
import type { CalculatorFormValues, FormErrors } from '../lib/calculatorForm'

interface StepProps {
  values: CalculatorFormValues
  errors: FormErrors
  onChange: (values: CalculatorFormValues) => void
}

function Selection({ name, label, help, choices, values, errors, onChange }: StepProps & {
  name: 'phase' | 'includeRebate'; label: string; help: string; choices: [string, string][]
}) {
  const { t } = useI18n()
  return <CalculatorField name={name} label={label} help={help} error={errors[name]}>
    <select id={name} name={name} required value={values[name]} aria-invalid={!!errors[name]}
      aria-describedby={errors[name] ? name + '-error' : undefined}
      onChange={event => onChange({ ...values, [name]: event.target.value })}>
      <option value="">{t("Choose an option")}</option>
      {choices.map(([value, text]) => <option key={value} value={value}>{t(text)}</option>)}
    </select>
  </CalculatorField>
}

export function HouseholdStep({ values, errors, onChange }: StepProps) {
  const { t } = useI18n()
  return (
    <div className="calc-fields">
      <div className="calc-full-width">
        <CalculatorField
          name="location" label="Location in Malaysia" error={errors.location}
          help="Choose the state or federal territory where the panels would be installed."
        >
          <select
            id="location" name="location" required value={values.location}
            aria-invalid={Boolean(errors.location)} aria-describedby={errors.location ? 'location-error' : undefined}
            onChange={(event) => onChange({ ...values, location: event.target.value })}
          >
            <option value="">{t("Select a state or federal territory")}</option>
            {locations.map((location) => <option key={location} value={location}>{t(location)}</option>)}
          </select>
        </CalculatorField>
      </div>
      <AmountField
        name="monthlyBillMyr" label="Recent monthly TNB bill" unit="RM" optional
        help="Used as a reference for quotation checks. The model calculates its own bill from kWh."
        value={values.monthlyBillMyr} error={errors.monthlyBillMyr}
        onChange={(value) => onChange({ ...values, monthlyBillMyr: value })}
      />
      <div className="calc-full-width"><p>{t("Use approximate map coordinates for your area. Only the rounded coordinates and panel angles are sent to the weather service.")}</p></div>
      <AmountField name="latitude" label="Latitude" unit="° N" value={values.latitude} error={errors.latitude}
        help="Copy the first map coordinate for your neighbourhood in Peninsular Malaysia."
        onChange={latitude => onChange({ ...values, latitude })} />
      <AmountField name="longitude" label="Longitude" unit="° E" value={values.longitude} error={errors.longitude}
        help="Copy the second map coordinate for the same neighbourhood."
        onChange={longitude => onChange({ ...values, longitude })} />
      <fieldset className="calc-full-width calc-months"><legend>{t("Electricity used in each month")}</legend>
        <p>{t("Use your last 12 bills. Enter each reading under its calendar month, in kWh. A bill in RM alone cannot supply these readings.")}</p>
        {values.monthlyUsageKwh && <p>{t("Your earlier single reading was {value} kWh. Enter it under the corresponding month.", { value: values.monthlyUsageKwh })}</p>}
        <div className="calc-month-grid">{months.map((month, i) => <AmountField key={month}
          name={'month' + i} label={month} unit="kWh" help={t('Use the kWh consumption shown on your {month} bill.', { month: t(month) })}
          value={values.monthlyKwh[i]} error={errors[`month${i}`]}
          onChange={value => onChange({ ...values, monthlyKwh: values.monthlyKwh.map((old, index) => index === i ? value : old) })} />)}</div>
      </fieldset>
    </div>
  )
}

export function UsageStep({ values, errors, onChange }: StepProps) {
  const { t } = useI18n()
  return (
    <div className="calc-fields"><fieldset className="calc-usage calc-full-width">
      <legend>{t("Daytime electricity usage")}</legend>
      {usageOptions.map((option) => (
        <label key={option.value} className="calc-choice" data-selected={values.daytimeUsage === option.value}>
          <input
            type="radio" name="daytimeUsage" required value={option.value}
            checked={values.daytimeUsage === option.value}
            aria-invalid={Boolean(errors.daytimeUsage)}
            aria-describedby={errors.daytimeUsage ? 'daytimeUsage-error' : undefined}
            onChange={() => onChange({ ...values, daytimeUsage: option.value })}
          />
          <span>
            <strong>{t(option.title)}</strong>
            <span>{t(option.description)}</span>
          </span>
        </label>
      ))}
      {errors.daytimeUsage && <p className="calc-error" id="daytimeUsage-error">{errors.daytimeUsage}</p>}
    </fieldset>
      <AmountField name="airconNightHours" label="Air conditioning per night" unit="hours"
        help="Enter typical nightly running time, from 0 to 12 hours." value={values.airconNightHours}
        error={errors.airconNightHours} onChange={airconNightHours => onChange({ ...values, airconNightHours })} />
      <Selection {...{ values, errors, onChange }} name="phase" label="Electricity supply" help="Check your supply details or ask the installer."
        choices={[['single', 'Single-phase'], ['three', 'Three-phase']]} />
    </div>
  )
}

export function QuotationStep({ values, errors, onChange }: StepProps) {
  return (
    <div className="calc-fields">
      <AmountField
        name="quotedSystemSizeKwp" label="Proposed solar system capacity" unit="kWp"
        help="Copy the capacity marked kWp (kilowatt-peak) from your quotation."
        value={values.quotedSystemSizeKwp} error={errors.quotedSystemSizeKwp}
        onChange={(value) => onChange({ ...values, quotedSystemSizeKwp: value })}
      />
      <AmountField
        name="quotedPriceMyr" label="Installation price before rebates" unit="RM"
        help="Use the full solar-only price before rebates, not a monthly instalment. Confirm the gross price with the installer if the quotation already deducts a rebate."
        value={values.quotedPriceMyr} error={errors.quotedPriceMyr}
        onChange={(value) => onChange({ ...values, quotedPriceMyr: value })}
      />
      <AmountField name="tiltDeg" label="Panel tilt from horizontal" unit="°" value={values.tiltDeg} error={errors.tiltDeg}
        help="Use the planned panel angle. A flat panel is 0° and vertical is 90°." onChange={tiltDeg => onChange({ ...values, tiltDeg })} />
      <AmountField name="azimuthDeg" label="Direction the panels face" unit="°" value={values.azimuthDeg} error={errors.azimuthDeg}
        help="Compass bearing: north 0°, east 90°, south 180°, west 270°." onChange={azimuthDeg => onChange({ ...values, azimuthDeg })} />
      <AmountField name="inverterKwac" label="Inverter AC rating" unit="kW AC" optional value={values.inverterKwac} error={errors.inverterKwac}
        help="Use the inverter’s AC output rating if stated. Otherwise the engine estimates it and discloses its assumption."
        onChange={inverterKwac => onChange({ ...values, inverterKwac })} />
      <Selection {...{ values, errors, onChange }} name="includeRebate" label="Rebate treatment" help="Only include a rebate you expect to qualify for. The model does not confirm eligibility."
        choices={[['no', 'Exclude rebate'], ['yes', 'Model the applicable rebate']]} />
      <AmountField
        name="claimedMonthlySavingsMyr" label="Installer’s claimed monthly savings" unit="RM" optional
        help="Enter the monthly savings stated by the installer. Leave this blank if the quote has no monthly figure."
        value={values.claimedMonthlySavingsMyr} error={errors.claimedMonthlySavingsMyr}
        onChange={(value) => onChange({ ...values, claimedMonthlySavingsMyr: value })}
      />
      <AmountField
        name="claimedPaybackYears" label="Installer’s claimed payback period" unit="years" optional
        help="Enter how many years the installer says it will take for savings to cover the system price."
        value={values.claimedPaybackYears} error={errors.claimedPaybackYears}
        onChange={(value) => onChange({ ...values, claimedPaybackYears: value })}
      />
    </div>
  )
}
