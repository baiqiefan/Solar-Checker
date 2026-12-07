import { afterEach, describe, expect, it, vi } from 'vitest'
import { DocumentError, extractDocument, readDocument } from '../../src/lib/readDocument'
import { DOCUMENT_LIMITS, redactDocumentText } from '../../src/lib/documentPrivacy'

const signal = () => new AbortController().signal
const file = (content: BlobPart, name = 'synthetic.pdf', type = 'application/pdf') => new File([content], name, {type})
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs() })

describe('local document boundary', () => {
  it('refuses empty, oversized, unsupported and incorrectly labeled documents before transmission', async () => {
    const fetcher = vi.fn()
    vi.stubGlobal('fetch', fetcher)
    for (const candidate of [file(''), file(new Uint8Array(DOCUMENT_LIMITS.fileBytes + 1)), file('photo', 'q.jpg', 'image/jpeg'),
      file('plain text'), file('%PDF-1.7\ntruncated'), file('%PDF-1.7\n%%EOF', 'q.pdf', 'image/png')]) {
      await expect(readDocument(candidate, signal())).rejects.toBeInstanceOf(DocumentError)
    }
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('removes common account, meter, identity, address and contact information but keeps bill lines/page layout', () => {
    const text = 'Customer name: Example Resident\n12 Jalan Example\nAccount number: 12345678901\n' +
      'Current charges RM150\nMeter number\n123456\nConsumption 700 kWh\nContact example@example.test'
    const clean = redactDocumentText(text)
    expect(clean).toContain('Current charges RM150\nConsumption 700 kWh')
    expect(clean).not.toMatch(/Resident|Jalan|123456|example@/)
  })

  it('removes Chinese-labelled private data while retaining amounts for review', () => {
    const source = ['客户姓名：示例客户', '地址：虚构地址', '账号：12345678', '本期电费 RM100', '电表编号：7654321', '用电量 490 kWh']
    expect(redactDocumentText(source.join('\n'))).toBe('本期电费 RM100\n用电量 490 kWh')
  })

  it('sends nothing without explicit consent and rejects blank or overly large selections', async () => {
    const fetcher = vi.fn()
    vi.stubGlobal('fetch', fetcher)
    await expect(extractDocument('bill', [{page:1,text:'Current charges RM90'}], signal(), false)).rejects.toThrow(/permission/i)
    for (const pages of [[], [{page:1,text:'  '}], [{page:1,text:'x'.repeat(16001)}]]) {
      await expect(extractDocument('bill', pages, signal(), true)).rejects.toBeInstanceOf(DocumentError)
    }
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('sends only reviewed redacted text to the separate backend and permits an explicit retry', async () => {
    vi.stubGlobal('window', {location: new URL('https://baiqiefan.github.io/Solar-Checker/')})
    vi.stubEnv('VITE_DOCUMENT_API_ORIGIN', '')
    const fetcher = vi.fn()
      .mockResolvedValueOnce(Response.json({code:'rate_limited'}, {status:429}))
      .mockResolvedValueOnce(Response.json({documentType:'quote', packages:[{label:'Document',fields:[
        {id:'systemKwp',value:'5',unit:'kWp',page:1,evidence:'Solar array 5 kWp',status:'extracted'},
      ]}]}))
    vi.stubGlobal('fetch', fetcher)
    const pages = [{page:1,text:'Account number 12345678901\nSolar array 5 kWp'}]
    await expect(extractDocument('quote', pages, signal(), true)).rejects.toThrow(/limit/i)
    const result = await extractDocument('quote', pages, signal(), true)
    expect(result.packages[0].fields.find(f => f.id === 'systemKwp')?.value).toBe('5')
    const [target, options] = fetcher.mock.calls[1]
    expect(new URL(target).pathname).toBe('/api/parse')
    expect(new URL(target).hostname).toBe('solar-checker-ilmu-backend.vercel.app')
    expect(options.credentials).toBe('omit')
    expect(JSON.parse(options.body)).toEqual({documentType:'quote',pages:[{page:1,text:'Solar array 5 kWp'}],consent:true})
  })

  it.each([
    ['https://baiqiefan.github.io/Solar-Checker/', 'https://documents.example', 'https://documents.example'],
    ['https://baiqiefan.github.io/Solar-Checker/', '', 'https://solar-checker-ilmu-backend.vercel.app'],
    ['http://localhost:5173/', '', 'http://localhost:3000'],
    ['http://127.0.0.1:4173/', '', 'http://127.0.0.1:3000'],
  ])('selects a document service independently of the solar origin at %s (%s)', async (site, documents, expected) => {
    vi.stubGlobal('window', {location: new URL(site)})
    vi.stubEnv('VITE_API_ORIGIN', 'https://weather.example')
    vi.stubEnv('VITE_DOCUMENT_API_ORIGIN', documents)
    const fetcher = vi.fn().mockResolvedValue(Response.json({code:'service_unavailable'}, {status:503}))
    vi.stubGlobal('fetch', fetcher)
    await expect(extractDocument('bill', [{page:1,text:'Current charges RM110.40'}], signal(), true)).rejects.toThrow(/unavailable/i)
    expect(String(fetcher.mock.calls[0][0])).toBe(expected + '/api/parse')
    expect(fetcher).toHaveBeenCalledTimes(1)
  })

  it.each(['http://localhost:3000', 'https://name:password@documents.example', 'https://documents.example/path',
    'https://documents.example/?query=1', 'https://documents.example/#section', 'invalid'])('rejects an invalid production document origin before sending text (%s)', async origin => {
    vi.stubGlobal('window', {location: new URL('https://baiqiefan.github.io/Solar-Checker/')})
    vi.stubEnv('VITE_DOCUMENT_API_ORIGIN', origin)
    const fetcher = vi.fn()
    vi.stubGlobal('fetch', fetcher)
    await expect(extractDocument('bill', [{page:1,text:'Current charges RM110.40'}], signal(), true)).rejects.toThrow(/unavailable/i)
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('treats HTML fallbacks, malformed responses and aborted requests as failures', async () => {
    vi.stubGlobal('window', {location: new URL('http://localhost:5173/')})
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(new Response('<html>Pages</html>'))
      .mockResolvedValueOnce(Response.json({documentType:'bill', packages:[] })))
    const pages = [{page:1,text:'Current charges RM90'}]
    for (let i=0; i<2; i++) await expect(extractDocument('bill', pages, signal(), true)).rejects.toBeInstanceOf(DocumentError)
    await expect(extractDocument('bill', pages, AbortSignal.abort(), true)).rejects.toMatchObject({name:'AbortError'})
  })
})
