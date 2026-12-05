/** Limits for the text-only document pipeline, independent of the provider's model context. */
export const DOCUMENT_LIMITS = { fileBytes: 5 * 1024 * 1024, pages: 6, textChars: 16_000, bodyBytes: 65_536 } as const

// Remove common account, address and contact blocks before the user previews the text.
// Free-form names or addresses can survive this pass, so the preview remains editable.
const privateLabel = /\b(?:customer\s*(?:name|address|id)|bill(?:ed)?\s+to|nama\s*(?:pelanggan|pengguna)|alamat(?:\s+(?:bekalan|surat|premis))?|(?:supply|billing|residential|service|installation)\s+address|(?:tnb\s+)?account\s*(?:no\b|number|id)|(?:no\.?|nombor)\s*(?:akaun|meter|kad\s*pengenalan)|meter\s*(?:no\b|number|id)|(?:nric|mykad|kad pengenalan)|bank\s*(?:details|account)|payment\s*(?:details|reference)|jomp[a]?y|bar\s*code|qr\s*code)\b/i
const boundary = /\b(?:kwh|kwp|wp|kw|rm|myr|tariff|tarif|billing period|tempoh bil|current charges?|caj semasa|invoice date|quotation|inverter|panel|battery|warranty|jumlah|penggunaan|consumption|total|payback|package|pakej|savings)\b|\b(?:RM|MYR)(?=\s*\d)/i
const chinesePrivateLabel = /姓名|(?:客[户戶]|用[户戶]|住[户戶])名[称稱]?|地址|(?:用[户戶]|[电電]表|[账帳][户戶]?)(?:[编編][号號]|[号號][码碼]?)|[银銀]行[账帳][户戶]|身[份分][证證]|(?:付款|支付)(?:[资資]料|[详詳]情|[参參]考[号號])/u
const chineseBoundary = /本期|[电電][费費]|用[电電]量|[应應]付|欠款|[账帳]期|太[阳陽]能|逆[变變]器|[电電]池|[报報][價价]|保[固修]|安[装裝][费費]/u
const street = /\b(?:jalan|lorong|persiaran|postkod|postcode|taman perumahan|apartment no|unit no)\b/i

export function redactDocumentText(text: string): string {
  let skipContinuation = false
  return text.normalize('NFKC').replace(/\r\n?/g, '\n').split('\n').flatMap(raw => {
    const line = raw.replace(/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim()
    if (!line) { skipContinuation = false; return [] }
    if (privateLabel.test(line) || chinesePrivateLabel.test(line) || street.test(line)) { skipContinuation = true; return [] }
    if (skipContinuation && !boundary.test(line) && !chineseBoundary.test(line)) return []
    skipContinuation = false
    return [line
      .replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g, '[redacted]')
      .replace(/\b\d{6}[- ]?\d{2}[- ]?\d{4}\b/g, '[redacted]')
      .replace(/(?:\+?60[- .]?|\b0)1\d[- .]?\d{3,4}[- .]?\d{4}\b/g, '[redacted]')
      .replace(/\b\d{9,}\b/g, '[redacted]')]
  }).join('\n')
}
