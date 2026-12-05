import { useI18n } from '../lib/i18n'
import { Check, ChevronLeft, ClipboardList } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { CalculatorReview } from '../components/CalculatorReview'
import { HouseholdStep, QuotationStep, UsageStep } from '../components/CalculatorSteps'
import { createExampleHousehold, hasCalculatorInputs } from '../lib/smartInputs'
import { createCalculatorSession } from '../lib/calculatorSession'
import InputConfirmation from '../components/InputConfirmation'
import { SyntheticNotice } from '../components/InputProvenance'
import { validateCalculatorStep } from '../lib/calculatorForm'
import type { CalculatorFormValues, FormErrors } from '../lib/calculatorForm'

const stages = [
  { name: 'Household information', short: 'Household', detail: 'Choose your location and enter the monthly kWh readings you have.' },
  { name: 'Electricity usage', short: 'Usage', detail: 'Choose the description that comes closest to a typical day in your home.' },
  { name: 'Solar quotation', short: 'Quotation', detail: 'Use the proposed solar-only system and its price before rebates. Battery operation is outside this model.' },
  { name: 'Review your answers', short: 'Review', detail: 'Check the details below. You can edit any section before calculating the estimate.' },
]

interface CalculatorPageProps {
  values: CalculatorFormValues
  onChange: (values: CalculatorFormValues, step?: number) => void
  step: number
  onStepChange: (step: number) => void
  fromQuote?: boolean
  onCalculate: () => void
}

export default function CalculatorPage({ values, onChange, step, onStepChange, onCalculate, fromQuote = false }: CalculatorPageProps) {
  const { t } = useI18n()
  const [submitting, setSubmitting] = useState(false)
  const [replacement, setReplacement] = useState<'example' | 'clear' | null>(null)
  const [editing, setEditing] = useState(false)
  const [validatedStep, setValidatedStep] = useState<number | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const form = useRef<HTMLFormElement>(null)
  const previousStep = useRef(step)
  const refocusAfterReplace = useRef(false)
  const errors = validatedStep === step ? validateCalculatorStep(step, values, t) : {}
  const stage = stages[step - 1]

  useLayoutEffect(() => {
    if (previousStep.current !== step || refocusAfterReplace.current) {
      heading.current?.focus()
      previousStep.current = step
      refocusAfterReplace.current = false
    }
  }, [step, values])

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

  function replaceInputs(action: 'example' | 'clear') {
    refocusAfterReplace.current = true
    setReplacement(null)
    setEditing(false)
    setValidatedStep(null)
    if (action === 'example') onChange(createExampleHousehold(), 4)
    else onChange(createCalculatorSession().values, 1)
  }
  const hasDraft = hasCalculatorInputs(values)
  const fields = { values, onChange, errors }

  return (
    <main className="calculator-page wrap" id="main-content">
      <div className="calc-intro">
        <h1>{t("Solar Calculator")}</h1>
        <p>{t("Review your electricity use and solar quotation in four steps.")}</p>
      </div>
      {values.provenance?.example && <SyntheticNotice />}
      <div className="smart-actions calc-tools">
        {step === 1 && <a className="button button-secondary" href={fromQuote ? '#quote-bill-import' : '#bill-import'}>{t('Read a TNB bill PDF')}</a>}
        {!fromQuote && !values.provenance?.example && <button type="button" className="button button-secondary"
          onClick={() => hasDraft ? setReplacement('example') : replaceInputs('example')}>{t('Try Example Data')}</button>}
        {!fromQuote && hasDraft && <button type="button" className="smart-link" onClick={() => setReplacement('clear')}>
          {t(values.provenance?.example ? 'Clear Example & Start My Own Analysis' : 'Start New Analysis')}</button>}
      </div>
      {replacement && <InputConfirmation title={t(replacement === 'example' ? 'Replace these entries with example data?' : 'Start a new analysis?')}
        description={t(replacement === 'example'
          ? 'The synthetic Raub household will replace this calculator draft. You can review every value before calculating.'
          : 'This clears your calculator answers from this tab so you can enter another quotation.')}
        confirmLabel={t(replacement === 'example' ? 'Load synthetic example' : 'Clear and start again')}
        onCancel={() => setReplacement(null)} onConfirm={() => replaceInputs(replacement)} />}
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
