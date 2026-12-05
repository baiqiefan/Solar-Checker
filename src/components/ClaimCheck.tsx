import { Calculator } from 'lucide-react'
import { checkClaimPayback, paybackEvidence, type ClaimAmounts } from '../lib/claimPayback'
import { useI18n } from '../lib/i18n'

export default function ClaimCheck({ amounts }: { amounts: ClaimAmounts }) {
  const { t } = useI18n()
  const check = checkClaimPayback(amounts)
  if (!check) return null
  return <aside className="claim-check calc-full-width quote-full-field" role="status">
    <h3><Calculator size={17} aria-hidden="true" />{t('Installer claim · simple payback')}</h3>
    <p className="claim-equation">{paybackEvidence(check, t)}</p>
    {check.years !== null && <p>{t(check.consistent ? 'The installer’s figures agree within their stated rounding.'
      : 'Ask which price, savings or incentives the installer used for the claimed payback.')}</p>}
    <p>{t('This checks the quoted arithmetic only. Independent performance is calculated separately. Financing, degradation, maintenance, tariff changes and other incentives can affect payback.')}</p>
  </aside>
}
