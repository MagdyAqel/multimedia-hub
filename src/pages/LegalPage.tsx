import { Card, PageHeader } from '../components/ui'
import { useI18n } from '../lib/i18n'

export default function LegalPage({ kind }: { kind: 'privacy' | 'terms' }) {
  const { t } = useI18n()
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={t(`legal.${kind}`)} />
      <Card className="space-y-4 p-5 leading-relaxed sm:p-8">
        <p>{t(`legal.${kind}Summary`)}</p>
        <p>{t(`legal.${kind}Usage`)}</p>
        <p>{t(`legal.${kind}Limits`)}</p>
      </Card>
    </div>
  )
}
