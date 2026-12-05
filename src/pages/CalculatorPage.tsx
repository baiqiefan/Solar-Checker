import { useI18n } from '../lib/i18n'
import { Check, ChevronLeft, ClipboardList } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { CalculatorReview } from '../components/CalculatorReview'
import { HouseholdStep, QuotationStep, UsageStep } from '../components/CalculatorSteps'
import { validateCalculatorStep } from '../lib/calculatorForm'
import type { CalculatorFormValues, FormErrors } from '../lib/calculatorForm'

const stages = [
  { name: 'Household information', short: 'Household', detail: 'Have your last 12 monthly kWh readings ready for the Peninsular Malaysian home you want to assess.' },
  { name: 'Electricity usage', short: 'Usage', detail: 'Choose the description that comes closest to a typical day in your home.' },
  { name: 'Solar quotation', short: 'Quotation', detail: 'Use the proposed solar-only system and its price before rebates. Battery operation is outside this model.' },
  { name: 'Review your answers', short: 'Review', detail: 'Check the details below. You can edit any section before calculating the estimate.' },
]

interface CalculatorPageProps {
  values: CalculatorFormValues
  onChange: (values: CalculatorFormValues) => void
  step: number
  onStepChange: (step: number) => void
  fromQuote?: boolean
  onCalculate: () => void
}

export default function CalculatorPage({ values, onChange, step, onStepChange, onCalculate, fromQuote = false }: CalculatorPageProps) {
  const { t } = useI18n()
  const [submitting, setSubmitting] = useState(false)
  const [editing, setEditing] = useState(false)
  const [validatedStep, setValidatedStep] = useState<number | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const form = useRef<HTMLFormElement>(null)
  const previousStep = useRef(step)
  const errors = validatedStep === step ? validateCalculatorStep(step, values, t) : {}
  const stage = stages[step - 1]

  useEffect(() => {
    if (previousStep.current !== step) {
      heading.current?.focus()
      previousStep.current = step
    }
  }, [step])

  function goTo(next: number) {
    setValidatedStep(null)
    onStepChange(next)
  }

  function showErrors(invalidStep: number, invalidFields: FormErrors) {
    onStepChange(invalidStep)
    setValidatedStep(invalidStep)
    const firstName = Object.keys(invalidFields)[0]
    requestAnimationFrame(() => form.current?.querySelector<HTMLElement>(`[name="${firstName}"]`)?.focus())
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting) return
    // Check all sections again on submission, including data restored by a parent.
    const toValidate = step === 4 ? [1, 2, 3] : [step]
    for (const candidate of toValidate) {
      const issues = validateCalculatorStep(candidate, values)
      if (Object.keys(issues).length) {
        showErrors(candidate, issues)
        return
      }
    }

    if (step === 4) {
      setSubmitting(true)
      onCalculate()
    } else {
      goTo(editing ? 4 : step + 1)
      setEditing(false)
    }
  }

  const fields = { values, onChange, errors }

  return (
    <main className="calculator-page wrap" id="main-content">
      <div className="calc-intro">
        <h1>{t("Solar Calculator")}</h1>
        <p>{t("Review your electricity use and solar quotation in four steps.")}</p>
      </div>
      {step === 1 && <p className="calc-import-link"><a className="button button-secondary"
        href={fromQuote ? '#quote-bill-import' : '#bill-import'}>{t("Read a TNB bill PDF")}</a></p>}
      <div className="calc-layout">
        <aside className="calc-progress" aria-label={t("Calculator progress")}>
          <div className="calc-progress-title"><ClipboardList size={18} aria-hidden="true" /> {t("Your progress")}</div>
          <ol>
            {stages.map((item, index) => (
              <li key={item.short} data-state={index + 1 < step ? 'complete' : index + 1 === step ? 'current' : 'upcoming'}
                aria-current={index + 1 === step ? 'step' : undefined}>
                <span className="calc-counter" aria-hidden="true">{index + 1 < step ? <Check size={15} /> : index + 1}</span>
                <span>{t(item.short)}</span>
              </li>
            ))}
          </ol>
        </aside>

        <form noValidate ref={form} onSubmit={handleSubmit} className="calc-card" aria-labelledby="calc-stage-heading">
          <div className="calc-section-top">
            <p className="eyebrow">{t("Step {step} of 4", { step })}</p>
            <h2 id="calc-stage-heading" tabIndex={-1} ref={heading}>{t(stage.name)}</h2>
            <p>{t(step === 4 && fromQuote ? 'Check your household and system details before returning to the quotation.' : stage.detail)}</p>
          </div>
          {step === 1 && <HouseholdStep {...fields} />}
          {step === 2 && <UsageStep {...fields} />}
          {step === 3 && <QuotationStep {...fields} />}
          {step === 4 && <CalculatorReview values={values} onEdit={(next) => { setEditing(true); goTo(next) }} />}
          {Object.keys(errors).length > 0 && <p role="alert" className="calc-error calc-error-summary">{t("Please check the highlighted fields.")}</p>}

          <div className="calc-actions">
            {step > 1 && (
              <button type="button" className="calc-back" onClick={() => { setEditing(false); goTo(step - 1) }}>
                <ChevronLeft size={17} aria-hidden="true" /> {t("Back")}
              </button>
            )}
            <button type="submit" disabled={submitting} className="button button-primary">
              {t(step === 4 ? (fromQuote ? 'Use these details for my quote' : 'Calculate My Solar Savings') : editing ? 'Save and review' : 'Next')}
            </button>
          </div>
        </form>
      </div>
    </main>
  )
}
