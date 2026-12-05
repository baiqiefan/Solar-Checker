import { useId, useLayoutEffect, useRef } from 'react'
import { useI18n } from '../lib/i18n'

interface Props {
  title: string
  description: string
  confirmLabel: string
  onCancel: () => void
  onConfirm: () => void
}

export default function InputConfirmation({ title, description, confirmLabel, onCancel, onConfirm }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  const { t } = useI18n()
  useLayoutEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  return <dialog ref={ref} className="quote-clear-dialog" aria-labelledby={id} aria-describedby={id + '-detail'} onCancel={onCancel}>
    <h2 id={id}>{title}</h2><p id={id + '-detail'}>{description}</p>
    <div className="quotation-actions">
      <button type="button" className="button button-secondary" autoFocus onClick={onCancel}>{t('Cancel')}</button>
      <button type="button" className="button button-primary" onClick={onConfirm}>{confirmLabel}</button>
    </div>
  </dialog>
}
