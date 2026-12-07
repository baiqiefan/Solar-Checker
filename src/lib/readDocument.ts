/// <reference types="vite/client" />
import { DOCUMENT_LIMITS, redactDocumentText } from './documentPrivacy'
import { parseExtraction, type DocumentPage, type DocumentType, type ExtractionResult } from './documentExtraction'

export class DocumentError extends Error {}

const pdfOnly = 'Choose a PDF with selectable text. Photos and scanned pages can be entered manually.'
const damaged = 'This PDF could not be read. Try downloading it again or use manual entry.'

export async function readDocument(file: File, signal: AbortSignal): Promise<DocumentPage[]> {
  signal.throwIfAborted()
  if (!file.size) throw new DocumentError('The selected file is empty.')
  if (file.size > DOCUMENT_LIMITS.fileBytes) throw new DocumentError('Choose a PDF of 5 MB or smaller.')
  if (!/\.pdf$/i.test(file.name) || (file.type && !['application/pdf', 'application/octet-stream'].includes(file.type))) throw new DocumentError(pdfOnly)
  const data = new Uint8Array(await file.arrayBuffer())
  signal.throwIfAborted()
  const ascii = new TextDecoder('latin1')
  if (!ascii.decode(data.subarray(0, 8)).startsWith('%PDF-') || !ascii.decode(data.subarray(-2048)).includes('%%EOF')) {
    throw new DocumentError(damaged)
  }
  const [pdfjs, workerAsset] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')])
  signal.throwIfAborted()
  pdfjs.GlobalWorkerOptions.workerSrc = workerAsset.default
  const task = pdfjs.getDocument({ data, stopAtErrors: true, useSystemFonts: false, disableFontFace: true, useWasm: false, verbosity: 0 })
  let timedOut = false
  const stop = () => { void task.destroy().catch(() => {}) }
  const timer = setTimeout(() => { timedOut = true; stop() }, 20_000)
  signal.addEventListener('abort', stop, { once: true })
  try {
    const doc = await task.promise
    if (doc.numPages > DOCUMENT_LIMITS.pages) throw new DocumentError('Select a PDF with up to 6 pages. You can export just the relevant pages.')
    const permissions = await doc.getPermissions()
    if (permissions && !permissions.has(pdfjs.PermissionFlag.COPY)) throw new DocumentError('This PDF restricts copying its text. Use manual entry or an authorized unrestricted copy.')
    const result: DocumentPage[] = []
    let rawChars = 0
    let retained = 0
    for (let i = 1; i <= doc.numPages; i++) {
      signal.throwIfAborted()
      const page = await doc.getPage(i)
      const reader = page.streamTextContent().getReader()
      const parts: string[] = []
      try {
        for (;;) {
          const { value, done } = await reader.read()
          if (done) break
          for (const item of value.items) {
            if (typeof item.str !== 'string') continue
            rawChars += item.str.length + 1
            if (rawChars > DOCUMENT_LIMITS.textChars * 4) throw new DocumentError('This document has too much text. Export fewer pages.')
            parts.push(item.str, item.hasEOL ? '\n' : ' ')
          }
        }
      } finally { reader.releaseLock(); page.cleanup() }
      const raw = parts.join('').trim()
      if (!raw) throw new DocumentError('A page has no readable text. Use a text PDF or enter the details manually.')
      const text = redactDocumentText(raw)
      retained += text.length
      if (retained > DOCUMENT_LIMITS.textChars) throw new DocumentError('The selected pages exceed the 16,000-character limit. Export fewer pages.')
      if (text.trim()) result.push({ page: i, text })
    }
    if (!result.length) throw new DocumentError('No document details remain after removing private information. Use manual entry.')
    return result
  } catch (error) {
    signal.throwIfAborted()
    if (timedOut) throw new DocumentError('Reading this PDF timed out. Try a smaller document or manual entry.')
    if (error instanceof DocumentError) throw error
    if (error instanceof Error && error.name === 'PasswordException') throw new DocumentError('This PDF is password-protected. Use manual entry or select an unlocked copy you are authorized to use.')
    throw new DocumentError(damaged)
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', stop)
    await task.destroy().catch(() => {})
  }
}

const errorText: Record<string, string> = {
  consent_required: 'Please confirm permission to process the selected text with ILMU.',
  invalid_document: 'Check the document type and the text you selected.',
  unsupported_media: 'The extraction service accepts reviewed text from a PDF.',
  too_large: 'The text is too long. Select fewer pages or shorten the preview.',
  duplicate_request: 'This document was just submitted. Wait briefly before trying again.',
  rate_limited: 'The extraction service has reached its request limit. Try again later or enter details manually.',
  authentication_failed: 'The backend could not access ILMU. Manual entry is available.',
  timeout: 'ILMU took too long to respond. Retry or enter the details manually.',
  invalid_response: 'ILMU could not return usable fields from this document. Retry or use manual entry.',
  forbidden_origin: 'The document service does not accept requests from this site. Use manual entry.',
  service_unavailable: 'Document extraction is unavailable. Your manual entries are still here.',
}

const publicDocumentOrigin = 'https://solar-checker-ilmu-backend.vercel.app'

function parseEndpoint(): URL {
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)
  const configured = import.meta.env.VITE_DOCUMENT_API_ORIGIN?.trim()
    || (local ? 'http://' + window.location.hostname + ':3000' : publicDocumentOrigin)
  let url: URL
  try { url = new URL(configured) } catch { throw new DocumentError(errorText.service_unavailable) }
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  if (url.username || url.password || url.search || url.hash || url.pathname !== '/' || (url.protocol !== 'https:' && !(local && loopback && url.protocol === 'http:'))) {
    throw new DocumentError(errorText.service_unavailable)
  }
  return new URL('/api/parse', url.origin)
}

export async function extractDocument(documentType: DocumentType, pages: DocumentPage[], signal: AbortSignal, consent: boolean): Promise<ExtractionResult> {
  if (consent !== true) throw new DocumentError(errorText.consent_required)
  const reviewed = pages.map(({ page, text }) => ({page, text: redactDocumentText(text)})).filter(p => p.text.trim())
  if (!reviewed.length || reviewed.length > DOCUMENT_LIMITS.pages) throw new DocumentError(errorText.invalid_document)
  if (reviewed.reduce((n, p) => n + p.text.length, 0) > DOCUMENT_LIMITS.textChars) throw new DocumentError(errorText.too_large)
  signal.throwIfAborted()
  const deadline = AbortSignal.timeout(55_000)
  const requestSignal = AbortSignal.any([signal, deadline])
  try {
    const response = await fetch(parseEndpoint(), { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ documentType, pages: reviewed, consent: true }), signal: requestSignal,
      credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer', cache: 'no-store' })
    if (!response.headers.get('content-type')?.includes('application/json')) throw new DocumentError(errorText.service_unavailable)
    const payload = await response.json()
    if (!response.ok) {
      const code = typeof payload?.code === 'string' && Object.hasOwn(errorText, payload.code) ? payload.code : 'service_unavailable'
      throw new DocumentError(errorText[code])
    }
    try { return parseExtraction(payload, documentType, reviewed) } catch { throw new DocumentError(errorText.invalid_response) }
  } catch (error) {
    signal.throwIfAborted()
    if (deadline.aborted) throw new DocumentError(errorText.timeout)
    if (error instanceof DocumentError) throw error
    throw new DocumentError(errorText.service_unavailable)
  }
}
