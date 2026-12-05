import { useI18n } from '../lib/i18n'
import { AmountField, CalculatorField } from './CalculatorField'
import TownFinder from './TownFinder'
import MonthlyUsage from './MonthlyUsage'
import { BearingSelector, TiltSelector } from './RoofInputs'
import SupplyPhase from './SupplyPhase'
import ClaimCheck from './ClaimCheck'
import { matchedTown } from '../lib/malaysiaTowns'
import { locations, usageOptions } from '../lib/calculatorForm'
import type { CalculatorFormValues, FormErrors } from '../lib/calculatorForm'

interface StepProps {
  values: CalculatorFormValues
  errors: FormErrors
  onChange: (values: CalculatorFormValues) => void
}

function Selection({ name, label, help, choices, values, errors, onChange }: StepProps & {
  name: 'includeRebate'; label: string; help: string; choices: [string, string][]
}) {
  const { t } = useI18n()
  return <CalculatorField name={name} label={label} help={help} error={errors[name]}>
    <select id={name} name={name} required value={values[name]} aria-invalid={!!errors[name]}
      aria-describedby={errors[name] ? name + '-error' : undefined}
      onChange={event => onChange({ ...values, [name]: event.target.value as CalculatorFormValues['includeRebate'] })}>
      <option value="">{t("Choose an option")}</option>
      {choices.map(([value, text]) => <option key={value} value={value}>{t(text)}</option>)}
    </select>
  </CalculatorField>
}

export function HouseholdStep({ values, errors, onChange }: StepProps) {
  const { t } = useI18n()
  return (
    <div className="calc-fields">
      <TownFinder values={values} onChange={onChange} />
      <div>
        <CalculatorField
          name="location" label="Location in Malaysia" error={errors.location}
          help="Choose the state or federal territory where the panels would be installed."
        >
          <select
            id="location" name="location" required value={values.location}
            aria-invalid={Boolean(errors.location)} aria-describedby={errors.location ? 'location-error' : undefined}
            onChange={event => onChange({ ...values, location: event.target.value,
              ...(matchedTown(values) ? { latitude: '', longitude: '' } : {}) })}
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
      <MonthlyUsage {...{ values, errors, onChange }} />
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
      <SupplyPhase values={values} onChange={onChange} error={errors.phase} />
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
      <BearingSelector {...{ values, errors, onChange }} />
      <TiltSelector {...{ values, errors, onChange }} />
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
      {(values.claimedPaybackYears || values.claimedMonthlySavingsMyr || values.claimRebateRm) && <AmountField name="claimRebateRm"
        label="Stated rebate still to deduct for this claim" unit="RM" optional value={values.claimRebateRm} error={errors.claimRebateRm}
        help="Enter only a written rebate used in the installer’s payback claim and still included in the price above. Leave blank if already deducted. This does not change the engine’s rebate settings."
        onChange={claimRebateRm => onChange({ ...values, claimRebateRm })} />}
      <ClaimCheck amounts={{ totalRm: values.quotedPriceMyr, monthlySavingsRm: values.claimedMonthlySavingsMyr,
        paybackYears: values.claimedPaybackYears, claimRebateRm: values.claimRebateRm }} />
    </div>
  )
}
