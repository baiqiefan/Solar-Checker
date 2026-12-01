import { AmountField, CalculatorField } from './CalculatorField'
import { locations, usageOptions } from '../lib/calculatorForm'
import type { CalculatorFormValues, FormErrors } from '../lib/calculatorForm'

interface StepProps {
  values: CalculatorFormValues
  errors: FormErrors
  onChange: (values: CalculatorFormValues) => void
}

export function HouseholdStep({ values, errors, onChange }: StepProps) {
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
            <option value="">Select a state or federal territory</option>
            {locations.map((location) => <option key={location}>{location}</option>)}
          </select>
        </CalculatorField>
      </div>
      <AmountField
        name="monthlyBillMyr" label="Monthly TNB electricity bill" unit="RM"
        help="Use the electricity charges for a typical month. Leave out any previous balance."
        value={values.monthlyBillMyr} error={errors.monthlyBillMyr}
        onChange={(value) => onChange({ ...values, monthlyBillMyr: value })}
      />
      <AmountField
        name="monthlyUsageKwh" label="Monthly electricity consumption" unit="kWh" optional
        help="Look for the number of kilowatt-hours used on the same monthly bill. Leave this blank if you only have the bill amount."
        value={values.monthlyUsageKwh} error={errors.monthlyUsageKwh}
        onChange={(value) => onChange({ ...values, monthlyUsageKwh: value })}
      />
    </div>
  )
}

export function UsageStep({ values, errors, onChange }: StepProps) {
  return (
    <fieldset className="calc-usage">
      <legend>Daytime electricity usage</legend>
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
            <strong>{option.title}</strong>
            <span>{option.description}</span>
          </span>
        </label>
      ))}
      {errors.daytimeUsage && <p className="calc-error" id="daytimeUsage-error">{errors.daytimeUsage}</p>}
    </fieldset>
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
        name="quotedPriceMyr" label="Quoted installation price" unit="RM"
        help="Use the total installation price on the quote. If you see monthly instalments, look for the full quoted price."
        value={values.quotedPriceMyr} error={errors.quotedPriceMyr}
        onChange={(value) => onChange({ ...values, quotedPriceMyr: value })}
      />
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
