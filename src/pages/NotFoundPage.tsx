import { ButtonLink, EmptyState } from '../components/ui'
import { useI18n } from '../lib/i18n'

export default function NotFoundPage() {
  const { t } = useI18n()
  return (
    <div className="mx-auto max-w-lg py-10">
      <EmptyState icon="alert" title={t('common.notFound')}>
        <p className="text-sm text-slate-600 dark:text-slate-400">{t('common.notFoundBody')}</p>
        <ButtonLink to="/" variant="secondary" size="sm">
          {t('common.goHome')}
        </ButtonLink>
      </EmptyState>
    </div>
  )
}
