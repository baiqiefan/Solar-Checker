import { useId, useState } from 'react'
import { locations, type CalculatorFormValues } from '../lib/calculatorForm'
import { fieldDefinitions, type ExtractionResult } from '../lib/documentExtraction'
import { buildBillPatch, buildQuotePatch } from '../lib/documentMapping'
import type { QuoteValues } from '../lib/quoteForm'

export type DocumentFormTarget =
  | { type: 'bill'; current: CalculatorFormValues; onConfirm: (patch: Partial<CalculatorFormValues>) => void }
  | { type: 'quote'; current: QuoteValues; onConfirm: (patch: Partial<QuoteValues>) => void }

type Package = ExtractionResult['packages'][number]
type Draft = Record<string, string>
type Field = Package['fields'][number]

const billReviewInputs = new Set(['billingMonth', 'periodStart', 'periodEnd', 'billingDays', 'currentKwh', 'currentChargesRm', 'location'])
const choiceFields = new Set(['batteryIncluded', 'taxesIncluded', 'maintenanceIncluded'])

function canUse(target: DocumentFormTarget, id: string) {
  return target.type === 'bill' ? billReviewInputs.has(id) : Object.hasOwn(target.current, id)
}

function currentValue(target: DocumentFormTarget, id: string, month: string) {
  if (target.type === 'quote') {
    if (!Object.hasOwn(target.current, id)) return ''
    const value = target.current[id as keyof QuoteValues]
    return choiceFields.has(id) && value === 'unknown' ? '' : value
  }
  if (id === 'currentChargesRm') return target.current.monthlyBillMyr
  if (id === 'location') return target.current.location
  if (id === 'currentKwh' && /^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    return target.current.monthlyKwh[Number(month.slice(5)) - 1] ?? ''
  }
  return ''
}

function selectionKey(target: DocumentFormTarget, id: string, month: string) {
  const value = currentValue(target, id, month)
  // Moving a reading to another calendar month always asks for a new selection.
  return id === 'currentKwh' ? month + '/' + value : value
}

function startingSelection(target: DocumentFormTarget, fields: Field[], draft: Draft) {
  const selected: Draft = {}
  for (const field of fields) {
    if (!canUse(target, field.id) || field.status !== 'extracted' || !field.value) continue
    const old = currentValue(target, field.id, draft.billingMonth ?? '')
    if ((!old || old === field.value) && (field.id !== 'currentKwh' || draft.billingMonth)) {
      selected[field.id] = selectionKey(target, field.id, draft.billingMonth ?? '')
    }
  }
  return selected
}

function PackageReview({ target, pkg }: { target: DocumentFormTarget; pkg: Package }) {
  const id = useId()
  const [draft, setDraft] = useState<Draft>(() => Object.fromEntries(pkg.fields.map(f => [f.id, f.value ?? ''])))
  const [selected, setSelected] = useState<Draft>(() => startingSelection(target, pkg.fields, draft))
  const [error, setError] = useState('')
  const month = draft.billingMonth ?? ''
  const fields = fieldDefinitions(target.type)
  const originals = new Map(pkg.fields.map(field => [field.id, field]))
  const chosen: Draft = {}
  for (const [key, saved] of Object.entries(selected)) {
    if (draft[key]?.trim() && selectionKey(target, key, month) === saved) chosen[key] = draft[key].trim()
  }

  function edit(key: string, value: string) {
    setDraft(current => ({ ...current, [key]: value }))
    setError('')
  }

  function select(key: string, use: boolean) {
    setSelected(current => {
      const next = { ...current }
      if (use) next[key] = selectionKey(target, key, month)
      else delete next[key]
      return next
    })
    setError('')
  }

  function confirm() {
    try {
      if (target.type === 'bill') {
        const patch = buildBillPatch(target.current, chosen)
        if (!Object.keys(patch).length) { setError('Choose a bill value to use in your calculator.'); return }
        target.onConfirm(patch)
      } else {
        const patch = buildQuotePatch(target.current, chosen)
        if (!Object.keys(patch).length) { setError('Choose at least one value to use in your quotation.'); return }
        target.onConfirm(patch)
      }
    } catch (cause) {
      // Local form mapping produces short messages for the homeowner.
      setError(cause instanceof Error ? cause.message : 'Check the selected values before continuing.')
    }
  }

  return <>
    <p className="import-intro">Check the values against your document. Tick the fields you want to use.</p>
    {target.type === 'bill' && <p className="import-note">For a monthly reading or current charges, confirm the billing month and both period dates. One bill fills one month.</p>}
    {pkg.fields.some(field => field.status !== 'extracted') &&
      <p className="import-note">Some details need your input. You can enter missing values here or later in the form.</p>}
    <div className="import-review-list">{fields.map(def => {
      const field = originals.get(def.id)
      const before = currentValue(target, def.id, month)
      const value = draft[def.id] ?? ''
      const editable = canUse(target, def.id)
      const inputId = id + '-' + def.id
      const selectedHere = Object.hasOwn(chosen, def.id)
      const qty = def.unit && !['text', 'none'].includes(def.unit) ? ' (' + def.unit + ')' : ''
      return <div className="import-field" key={def.id}>
        <div className="import-field-main">
          {editable ? <label htmlFor={inputId}>{def.label}{qty}</label> : <strong>{def.label}{qty}</strong>}
          <span className="import-field-status">{({ extracted: 'AI-extracted', missing: 'Missing', ambiguous: 'Ambiguous', invalid: 'Check source' })[field?.status ?? 'missing']}</span>
        </div>
        {editable
          ? <div className="import-edit">
              {def.id === 'location' || choiceFields.has(def.id)
                ? <select id={inputId} value={value} onChange={e => edit(def.id, e.target.value)}>
                    <option value="">Choose a value</option>
                    {(def.id === 'location' ? locations : ['yes', 'no', 'unknown']).map(v => <option key={v} value={v}>{v}</option>)}
                  </select>
                : <input id={inputId} value={value} maxLength={200}
                    type={def.id === 'billingMonth' ? 'month' : ['periodStart','periodEnd','quoteDate'].includes(def.id) ? 'date' : 'text'}
                    onChange={e => edit(def.id, e.target.value)} />}
              <label className="import-check"><input type="checkbox" checked={selectedHere} disabled={!value.trim()}
                onChange={e => select(def.id, e.target.checked)} aria-label={'Use ' + def.label} /> Use</label>
            </div>
          : <p>{value || 'Unavailable'} · For reference</p>}
        {before && <p className="import-existing">Current form value{def.id === 'currentKwh' && month ? ' for ' + month : ''}: <strong>{before}</strong>
          {before !== value && <> · {selectedHere ? 'Will be replaced on confirmation' : 'Will be kept'}</>}</p>}
        {field?.evidence && <p className="import-evidence">{field.page && <>Page {field.page} · </>}<q>{field.evidence}</q></p>}
      </div>
    })}</div>
    {error && <p role="alert" className="import-error">{error}</p>}
    <button className="button button-primary" type="button" disabled={!Object.keys(chosen).length}
      onClick={confirm}>Confirm &amp; Use This Information</button>
  </>
}

export function DocumentReview({ target, result }: { target: DocumentFormTarget; result: ExtractionResult }) {
  const id = useId()
  const [option, setOption] = useState(result.packages.length === 1 ? '0' : '')
  const pkg = option === '' ? undefined : result.packages[Number(option)]
  return <section className="import-review" aria-labelledby={id}>
    <h3 id={id} tabIndex={-1}>Review Your Extracted Information</h3>
    <p>ILMU extracted these details. Confirm them before using them in the form.</p>
    {result.packages.length > 1 && <label className="import-package">Choose one quotation package
      <select value={option} onChange={e => setOption(e.target.value)}>
        <option value="">Select a package</option>
        {result.packages.map((p, i) => <option key={i} value={String(i)}>{p.label || ('Package ' + (i + 1))}</option>)}
      </select>
    </label>}
    {pkg && <PackageReview key={option} target={target} pkg={pkg} />}
  </section>
}
