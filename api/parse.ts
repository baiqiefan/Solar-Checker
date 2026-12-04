import { createHmac, randomBytes } from 'node:crypto'
import type { DocumentPage, DocumentType } from '../src/lib/documentExtraction.js'
import { redactDocumentText } from '../src/lib/documentPrivacy.js'
import { boundedJson, configuredKey, extractWithIlmu, ParseError } from './_lib/llm/ilmu.js'

export const config = { maxDuration: 60 }

const pagesOrigin = 'https://baiqiefan.github.io'
const localOrigins = new Set(['http://localhost:5173', 'http://127.0.0.1:5173',
  'http://localhost:4173', 'http://127.0.0.1:4173', 'http://localhost:3000', 'http://127.0.0.1:3000'])

function responseHeaders(request: Request) {
  const headers = new Headers({ 'Cache-Control': 'no-store', Vary: 'Origin', 'X-Content-Type-Options': 'nosniff' })
  const origin = request.headers.get('origin') ?? ''
  if (origin === pagesOrigin || (process.env.VERCEL_ENV !== 'production' && localOrigins.has(origin))) {
    headers.set('Access-Control-Allow-Origin', origin)
    headers.set('Access-Control-Allow-Methods', 'POST, OPTIONS')
    headers.set('Access-Control-Allow-Headers', 'Content-Type')
  }
  return headers
}

function failure(error: unknown, headers: Headers) {
  const issue = error instanceof ParseError ? error : new ParseError('service_unavailable', 503)
  return Response.json({ code: issue.code }, { status: issue.status, headers })
}

export function OPTIONS(request: Request) {
  const headers = responseHeaders(request)
  if (!headers.has('Access-Control-Allow-Origin')) return failure(new ParseError('forbidden_origin', 403), headers)
  return new Response(null, { status: 204, headers })
}

function validateInput(raw: unknown): {documentType: DocumentType; pages: DocumentPage[]} {
  const invalid = new ParseError('invalid_document', 400)
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw invalid
  const input = raw as Record<string, unknown>
  if (input.consent !== true) throw new ParseError('consent_required', 400)
  if (Object.keys(input).some(key => !['consent','documentType','pages'].includes(key))) throw invalid
  if (input.documentType !== 'bill' && input.documentType !== 'quote') throw invalid
  if (!Array.isArray(input.pages) || !input.pages.length) throw invalid
  if (input.pages.length > 6) throw new ParseError('too_large', 413)
  let chars = 0
  let lastPage = 0
  const pages: DocumentPage[] = []
  for (const entry of input.pages) {
    if (!entry || typeof entry !== 'object' || Object.keys(entry).some(key => key !== 'page' && key !== 'text')) throw invalid
    const { page, text } = entry
    if (!Number.isInteger(page) || page <= lastPage || page > 6 || typeof text !== 'string'
      || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(text)) throw invalid
    lastPage = page
    chars += text.length
    if (chars > 16_000) throw new ParseError('too_large', 413)
    const minimized = redactDocumentText(text).trim()
    if (minimized) pages.push({ page, text: minimized })
  }
  if (!pages.length) throw invalid
  return { documentType: input.documentType, pages }
}

// Warm-instance guard. Vercel Firewall and provider budgets cover simultaneous
// instances and cold starts. Keep only salted fingerprints and expiry timestamps.
const salt = randomBytes(32)
const digest = (value: string) => createHmac('sha256', salt).update(value).digest('hex')
const calls = new Map<string, {used:number; expires:number}>()
const inFlight = new Set<string>()
let dailyCalls = 0
let resetDailyAt = 0

function reserve(request: Request, documentType: DocumentType, pages: DocumentPage[]) {
  const now = Date.now()
  for (const [key, bucket] of calls) if (bucket.expires <= now) calls.delete(key)
  if (now >= resetDailyAt) { dailyCalls = 0; resetDailyAt = now + 86_400_000 }
  // Trust the hosting platform's overwritten client IP on Vercel only.
  const ip = process.env.VERCEL === '1' ? request.headers.get('x-vercel-forwarded-for') ?? 'unknown' : 'local'
  const client = digest(ip)
  const job = digest(JSON.stringify([client, documentType, pages]))
  if (inFlight.has(job)) throw new ParseError('duplicate_request', 409)
  const bucket = calls.get(client) ?? { used: 0, expires: now + 600_000 }
  if (inFlight.size >= 2 || dailyCalls >= 48 || bucket.used >= 4) throw new ParseError('rate_limited', 429)
  inFlight.add(job)
  bucket.used++
  calls.set(client, bucket)
  dailyCalls++
  return () => { inFlight.delete(job) }
}

export async function POST(request: Request) {
  const headers = responseHeaders(request)
  try {
    if (!headers.has('Access-Control-Allow-Origin')) throw new ParseError('forbidden_origin', 403)
    if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
      throw new ParseError('unsupported_media', 415)
    }
    const body = await boundedJson(request, 64 * 1024, new ParseError('too_large', 413), new ParseError('invalid_document', 400))
    const { documentType, pages } = validateInput(body)
    const key = configuredKey()
    const release = reserve(request, documentType, pages)
    try {
      const result = await extractWithIlmu(documentType, pages, key, request.signal)
      return Response.json(result, { headers })
    } finally { release() }
  } catch (error) {
    return failure(error, headers)
  }
}
