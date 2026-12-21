import type { useResourcePages } from '../api/catalog'
import { useI18n } from '../lib/i18n'
import { Button, InlineAlert } from './ui'

type Props = Pick<ReturnType<typeof useResourcePages>,
  'hasNextPage' | 'isFetchingNextPage' | 'isFetchNextPageError' | 'fetchNextPage'>

export function LoadMoreResources({ hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage }: Props) {
  const { t } = useI18n()
  if (!hasNextPage) return null
  return (
    <div className="mt-4 space-y-3">
      {isFetchNextPageError && <InlineAlert>{t('search.pageError')}</InlineAlert>}
      <Button variant="secondary" loading={isFetchingNextPage} onClick={() => void fetchNextPage()}>
        {t('common.loadMore')}
      </Button>
    </div>
  )
}
