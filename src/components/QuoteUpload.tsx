import { FileUp } from 'lucide-react'
import './quoteForm.css'

export default function QuoteUpload() {
  return (
    <section className="quote-upload" aria-labelledby="quote-upload-title">
      <span className="quote-file-icon"><FileUp aria-hidden="true" size={25} /></span>
      <div>
        <h2 id="quote-upload-title">Upload your solar quotation</h2>
        <p id="quote-upload-status">PDF and image extraction is planned for Phase 6. Use manual entry to review a quotation today.</p>
      </div>
      <label className="quote-file-disabled" htmlFor="quote-file">Document upload unavailable</label>
      <input type="file" id="quote-file" disabled accept="application/pdf,image/*" aria-describedby="quote-upload-status" hidden />
    </section>
  )
}
