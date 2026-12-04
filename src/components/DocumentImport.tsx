import { useEffect, useId, useRef, useState } from 'react'
import { FileText, Upload } from 'lucide-react'
import type { CalculatorFormValues } from '../lib/calculatorForm'
import type { QuoteValues } from '../lib/quoteForm'
import type { DocumentPage, ExtractionResult } from '../lib/documentExtraction'
import { DocumentError, extractDocument, readDocument } from '../lib/readDocument'
import { DocumentReview, type DocumentFormTarget } from './DocumentReview'
import './documentImport.css'

type Props = DocumentFormTarget & { onManual?: () => void }
type Stage = 'empty' | 'reading' | 'selected' | 'extracting' | 'review'
const excerptLimit = 16000

export function canExtract(stage: Stage, consent: boolean, pages: DocumentPage[]) {
  const length = pages.reduce((n, page) => n + page.text.length, 0)
  return stage === 'selected' && consent && length <= excerptLimit && pages.some(page => page.text.trim().length > 0)
}

function sizeDescription(size: number) {
  return size >= 1024 * 1024 ? (size / (1024 * 1024)).toFixed(1) + ' MB' : Math.ceil(size / 1024) + ' KB'
}

export default function DocumentImport(props: Props) {
  const id = useId()
  const picker = useRef<HTMLInputElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const activeRequest = useRef<AbortController | null>(null)
  const [stage, setStage] = useState<Stage>('empty')
  const [file, setFile] = useState<File | null>(null)
  const [pages, setPages] = useState<DocumentPage[]>([])
  const [result, setResult] = useState<ExtractionResult | null>(null)
  const [consent, setConsent] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => () => { activeRequest.current?.abort() }, [])
  useEffect(() => {
    if (stage === 'review') heading.current?.parentElement?.querySelector<HTMLHeadingElement>('.import-review h3')?.focus()
  }, [stage])

  function clear() {
    activeRequest.current?.abort()
    activeRequest.current = null
    setStage('empty')
    setFile(null)
    setPages([])
    setResult(null)
    setConsent(false)
    setError('')
    setNotice('')
    setDragging(false)
    if (picker.current) picker.current.value = ''
  }

  async function choose(files: FileList | null) {
    if (!files?.length) return
    const next = files[0]
    const count = files.length
    clear()
    if (count !== 1) { setError('Choose one PDF at a time.'); return }
    setFile(next)
    setStage('reading')
    const controller = new AbortController()
    activeRequest.current = controller
    try {
      const parsed = await readDocument(next, controller.signal)
      if (controller.signal.aborted) return
      setPages(parsed)
      setStage('selected')
    } catch (cause) {
      if (controller.signal.aborted) return
      setError(cause instanceof DocumentError ? cause.message : 'This file could not be read. Try another text PDF or enter the details manually.')
      setStage('empty')
    } finally {
      if (activeRequest.current === controller) activeRequest.current = null
    }
  }

  function editPage(num: number, value: string) {
    setConsent(false)
    setError('')
    setNotice('')
    setPages(current => current.map(page => page.page === num ? { ...page, text: value } : page))
  }

  async function send() {
    if (activeRequest.current || !canExtract(stage, consent, pages)) return
    const controller = new AbortController()
    activeRequest.current = controller
    setStage('extracting')
    setError('')
    setNotice('')
    try {
      const approved = pages.filter(page => page.text.trim())
      const extracted = await extractDocument(props.type, approved, controller.signal, consent)
      if (controller.signal.aborted) return
      setResult(extracted)
      setStage('review')
    } catch (cause) {
      if (controller.signal.aborted) return
      setError(cause instanceof DocumentError ? cause.message : 'The extraction service is unavailable. Retry or continue manually.')
      setStage('selected')
    } finally {
      if (activeRequest.current === controller) activeRequest.current = null
    }
  }

  function cancel() {
    if (stage === 'reading') clear()
    else {
      activeRequest.current?.abort()
      activeRequest.current = null
      setStage('selected')
      setConsent(false)
    }
    setNotice('Cancelled. You can continue manually or try again.')
  }

  function done() {
    clear()
    setNotice('Confirmed values have been added. Review the form before continuing.')
    heading.current?.focus()
  }

  const reviewTarget: DocumentFormTarget = props.type === 'bill'
    ? { ...props, onConfirm: (patch: Partial<CalculatorFormValues>) => { props.onConfirm(patch); done() } }
    : { ...props, onConfirm: (patch: Partial<QuoteValues>) => { props.onConfirm(patch); done() } }
  const working = stage === 'reading' || stage === 'extracting'
  const tooLong = pages.reduce((sum, p) => sum + p.text.length, 0) > excerptLimit

  return <section className="document-import" aria-labelledby={id + 'title'}>
    <div className="import-top">
      <span className="import-icon" aria-hidden="true"><FileText size={24} /></span>
      <div><h2 id={id + 'title'} ref={heading} tabIndex={-1}>{props.type === 'bill' ? 'Import a TNB bill' : 'Import a solar quotation'}</h2>
        <p>Read a document with ILMU and choose which details to add.</p></div>
    </div>
    <div className="import-kind"><label htmlFor={id + 'kind'}>Document type</label>
      <select id={id + 'kind'} value={props.type} onChange={e => {
        clear()
        window.location.hash = e.target.value === 'bill' ? 'bill-import' : 'quote-import'
      }}>
        <option value="bill">TNB electricity bill</option><option value="quote">Solar installation quotation</option>
      </select>
    </div>
    <input ref={picker} hidden type="file" accept=".pdf,application/pdf" aria-label="Select a text PDF"
      onChange={e => { void choose(e.currentTarget.files) }} />
    {!file && <div className={'import-drop' + (dragging ? ' is-dragging' : '')}
      onDragOver={e => { e.preventDefault(); setDragging(true) }} onDragLeave={() => setDragging(false)}
      onDrop={e => { e.preventDefault(); void choose(e.dataTransfer.files) }}>
      <Upload size={24} aria-hidden="true" />
      <div><strong>Drop a text PDF here</strong><p>Up to 5 MB and 6 pages. Use manual entry for scans or photos.</p></div>
      <button type="button" className="button button-secondary" onClick={() => picker.current?.click()}>Browse files</button>
    </div>}
    {file && <div className="import-file">
      <div><strong>{file.name}</strong><small>{sizeDescription(file.size)}</small></div>
      <button type="button" className="import-link" onClick={() => picker.current?.click()}>Replace file</button>
      <button type="button" className="import-link" onClick={clear}>Remove file</button>
    </div>}
    {working && <div className="import-progress" role="status" aria-live="polite">
      <span>{stage === 'reading' ? 'Checking the PDF and reading its text on this device…' : 'Sending the approved text to ILMU and waiting for extraction…'}</span>
      <button className="import-link" type="button" onClick={cancel}>Cancel</button>
    </div>}
    {stage === 'selected' && <>
      <h3>Check the text to send</h3>
      <p>Remove names, addresses, account numbers and payment details below. Leave a page blank to exclude it. Only the text you approve is sent.</p>
      <div className="import-pages">{pages.map(page =>
        <label key={page.page}>Page {page.page}<textarea rows={4} spellCheck={false} value={page.text}
          onChange={e => editPage(page.page, e.target.value)} /></label>)}</div>
      {tooLong && <p role="alert" className="import-error">Shorten the text to 16,000 characters across all pages.</p>}
      <label className="import-consent"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} />
        <span>I agree to send the text shown above to ILMU, an external AI service, to extract fields for this {props.type === 'bill' ? 'bill' : 'quotation'}.</span></label>
      <button type="button" className="button button-primary" disabled={!canExtract(stage, consent, pages)} onClick={() => void send()}>
        {error ? 'Retry extraction' : 'Extract with ILMU'}</button>
    </>}
    {stage === 'review' && result && <>
      <DocumentReview target={reviewTarget} result={result} />
      <details className="import-source"><summary>View the text sent to ILMU</summary>
        {pages.filter(p => p.text.trim()).map(page => <div key={page.page}><strong>Page {page.page}</strong><pre>{page.text}</pre></div>)}</details>
    </>}
    {error && <p role="alert" className="import-error">{error}</p>}
    {notice && <p role="status" className="import-note">{notice}</p>}
    <button type="button" className="import-link import-manual" onClick={() => {
      clear()
      if (props.onManual) props.onManual()
      else if (props.type === 'quote') window.location.hash = 'quote-entry'
      else document.getElementById('location')?.focus()
    }}>Continue with manual entry</button>
  </section>
}
