import { useI18n } from '../lib/i18n'
import { FileUp } from 'lucide-react'
import './quoteForm.css'

export default function QuoteUpload() {
  const { t } = useI18n()
  return (
    <section className="quote-upload" aria-labelledby="quote-upload-title">
      <span className="quote-file-icon"><FileUp aria-hidden="true" size={25} /></span>
      <div>
        <h2 id="quote-upload-title">{t("Upload your solar quotation")}</h2>
        <p id="quote-upload-status">{t("Import a text PDF. Review the information ILMU finds before adding it to your quotation.")}</p>
      </div>
      <a className="button button-secondary" href="#quote-import" aria-describedby="quote-upload-status">{t("Read a quotation PDF")}</a>
    </section>
  )
}
