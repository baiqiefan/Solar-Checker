import { useI18n } from '../lib/i18n'
import { useRef, useState, type FormEvent, type ReactNode } from 'react'
import { ChevronDown, FileCheck2 } from 'lucide-react'
import { validateQuote, type QuoteValues } from '../lib/quoteForm'
import { AmountField, CalculatorField } from './CalculatorField'
import ClaimCheck from './ClaimCheck'
import './quoteForm.css'

interface QuoteFormProps {
  values: QuoteValues
  onChange: (values: QuoteValues) => void
  onSubmit: () => void
}

function OptionalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="quote-extra" data-quote-group="">
      <summary><span>{title}</span><ChevronDown size={18} aria-hidden="true" /></summary>
      <div className="quote-field-grid">{children}</div>
    </details>
  )
}

export default function QuoteForm({ values, onChange, onSubmit }: QuoteFormProps) {
  const { t } = useI18n()
  const [checked, setChecked] = useState(false)
  const form = useRef<HTMLFormElement>(null)
  const errors = checked ? validateQuote(values) : {}

  function update(name: keyof QuoteValues, value: string) {
    const next = { ...values, [name]: value }
    if (name === 'batteryIncluded' && value === 'no') next.batteryKwh = ''
    onChange(next)
  }

  function amount(name: keyof QuoteValues, label: string, unit: string, help: string, required = false) {
    return <AmountField name={name} label={t(label)} unit={t(unit)} help={t(help)} optional={!required}
      value={values[name]} error={errors[name] && t(errors[name])} onChange={value => update(name, value)} />
  }

  function text(name: keyof QuoteValues, label: string, help: string, required = false) {
    return (
      <CalculatorField name={name} label={t(label)} help={t(help)} optional={!required} error={errors[name] && t(errors[name])}>
        <input className="quote-text" name={name} id={name} type={name === 'quoteDate' ? 'date' : 'text'}
          value={values[name]} onChange={event => update(name, event.target.value)} autoComplete="off"
          required={required} aria-invalid={Boolean(errors[name])} aria-describedby={errors[name] ? name + '-error' : undefined} />
      </CalculatorField>
    )
  }

  function choice(name: keyof QuoteValues, label: string, help: string) {
    return (
      <CalculatorField name={name} label={t(label)} help={t(help)} optional error={errors[name] && t(errors[name])}>
        <select name={name} id={name} value={values[name]} onChange={event => update(name, event.target.value)}
          aria-invalid={Boolean(errors[name])} aria-describedby={errors[name] ? name + '-error' : undefined}>
          <option value="unknown">{t("Unknown")}</option><option value="yes">{t("Yes")}</option><option value="no">{t("No")}</option>
        </select>
      </CalculatorField>
    )
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setChecked(true)
    const firstInvalid = Object.keys(validateQuote(values))[0]
    if (firstInvalid) {
      const control = form.current?.elements.namedItem(firstInvalid)
      if (control instanceof HTMLElement) {
        const section = control.closest<HTMLDetailsElement>('details[data-quote-group]')
        if (section) section.open = true
        requestAnimationFrame(() => control.focus())
      }
      return
    }
    onSubmit()
  }

  return (
    <form className="quote-form" aria-labelledby="quote-essentials" ref={form} onSubmit={submit} noValidate>
      <header className="quote-form-heading">
        <h2 id="quote-essentials">{t("Quotation essentials")}</h2>
        <p>{t("Enter these three required details from your quotation.")}</p>
      </header>
      <div className="quote-field-grid quote-essentials-grid">
        <div className="quote-full-field">{text('installerName', 'Solar installation company', 'Use the business name on the quote. A salesperson’s name is unnecessary.', true)}</div>
        {amount('systemKwp', 'Proposed system capacity', 'kWp', 'kWp is the peak power rating of all solar panels together. Look for the DC panel capacity on your quotation.', true)}
        {amount('totalRm', 'Total quoted installation price', 'RM', 'Enter the full installation price as quoted. You can record whether taxes and extras are included below.', true)}
      </div>
      <div className="quote-form-heading optional-heading">
        <h3>{t("Optional quotation details")}</h3>
        <p>{t("Add the figures your installer supplied. Leave anything unspecified blank.")}</p>
      </div>
      <OptionalSection title={t("Quotation reference and date")}>
        {text('reference', 'Quotation reference number', 'Use the quotation number if you want it on the printed report.')}
        {text('quoteDate', 'Quotation date', 'Use the date the installer issued the quotation.')}
      </OptionalSection>
      <OptionalSection title={t("Equipment and battery")}>
        {amount('panelCount', 'Number of solar panels', 'panels', 'Enter the total number of panels included in the price.')}
        {amount('panelWp', 'Individual panel wattage', 'Wp', 'Wp is the peak wattage of one panel. For a mixture of models with different wattages, leave this blank.')}
        {text('panelBrand', 'Solar panel brand or model', 'Use the brand and model from the quote, if stated.')}
        {text('inverter', 'Inverter brand and model', 'The inverter converts solar panel output into electricity your home can use.')}
        {choice('batteryIncluded', 'Is a battery included?', 'Choose Unknown if the quote does not say whether a battery is included.')}
        {values.batteryIncluded !== 'no' && amount('batteryKwh', 'Battery capacity', 'kWh', 'Battery capacity is the amount of energy the battery can store. Copy the kWh rating if stated.')}
      </OptionalSection>
      <OptionalSection title={t("Itemized costs and fees")}>
        {amount('panelCostRm', 'Solar panels', 'RM', 'Enter the combined cost of the panels.')}
        {amount('inverterCostRm', 'Inverter', 'RM', 'Enter the quoted cost of the inverter or inverters.')}
        {amount('labourCostRm', 'Installation and labour', 'RM', 'Enter the installation and labour amount listed separately.')}
        {amount('batteryCostRm', 'Battery', 'RM', 'Enter the battery cost if shown. Use zero only when the amount is known to be zero.')}
        {amount('otherFeesRm', 'Other fees', 'RM', 'Combine additional itemized fees, without counting amounts entered above.')}
        {choice('taxesIncluded', 'Are taxes and additional charges included?', 'Choose Yes only if the quotation confirms taxes and additional installation charges are included in the total.')}
      </OptionalSection>
      <OptionalSection title={t("Installer’s financial claims")}>
        {amount('monthlySavingsRm', 'Claimed monthly electricity savings', 'RM', 'Copy the monthly saving stated by the installer.')}
        {amount('annualSavingsRm', 'Claimed annual electricity savings', 'RM', 'Enter the stated annual saving. Leave this blank if only a monthly saving is given.')}
        {amount('paybackYears', 'Claimed payback period', 'years', 'Payback is the time the installer says it will take for savings to cover the installation cost.')}
        {amount('claimRebateRm', 'Stated rebate still to deduct for this claim', 'RM', 'Enter only a written rebate used in the installer’s payback claim and still included in the price above. Leave blank if already deducted. This does not change the engine’s rebate settings.')}
        <ClaimCheck amounts={values} />
        {amount('annualGenerationKwh', 'Claimed annual solar generation', 'kWh', 'Look for the total electricity the installer expects the system to generate in one year.')}
      </OptionalSection>
      <OptionalSection title={t("Warranties and maintenance")}>
        {amount('productWarrantyYears', 'Panel product warranty', 'years', 'Enter the period for panel manufacturing defects.')}
        {amount('performanceWarrantyYears', 'Panel performance warranty', 'years', 'Enter the period for the panel output guarantee. It may differ from the product warranty.')}
        {amount('inverterWarrantyYears', 'Inverter warranty', 'years', 'Enter the stated warranty period for the inverter.')}
        {amount('workmanshipWarrantyYears', 'Workmanship warranty', 'years', 'Enter the warranty period covering the installation work.')}
        {choice('maintenanceIncluded', 'Is maintenance included?', 'Choose Unknown if the installer has not stated the maintenance terms.')}
        {amount('annualMaintenanceRm', 'Estimated annual maintenance cost', 'RM', 'Copy the amount stated for maintenance per year. Leave it blank if it has not been quoted.')}
      </OptionalSection>
      {Object.keys(errors).length > 0 && <p className="calc-error" role="alert">{t("Please check the highlighted fields before generating your review.")}</p>}
      <div className="quote-form-actions"><button className="button button-primary" type="submit">
        <FileCheck2 size={18} aria-hidden="true" />{t("Generate quotation review")}
      </button></div>
    </form>
  )
}
