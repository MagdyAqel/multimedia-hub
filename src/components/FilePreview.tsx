import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { getResourceUrl } from '../api/catalog'
import { officeViewerUrl, previewKind } from '../lib/files'
import { useI18n } from '../lib/i18n'
import type { Resource } from '../lib/types'
import { Button, Dialog, ErrorState, Icon, InlineAlert, LoadingState, buttonClasses } from './ui'

export function FilePreviewDialog({ resource, onClose }: { resource: Resource | null; onClose: () => void }) {
  const { t, pick } = useI18n()
  return (
    <Dialog open={!!resource} onClose={onClose} title={resource ? pick(resource, 'title') : ''} size="xl">
      {resource && <PreviewBody resource={resource} />}
      <span className="sr-only">{t('resource.preview')}</span>
    </Dialog>
  )
}

function PreviewBody({ resource }: { resource: Resource }) {
  const { t, pick } = useI18n()
  const [office, setOffice] = useState(false)
  const kind = previewKind(resource.mime_type, resource.file_name ?? resource.external_url)
  const url = useQuery({
    queryKey: ['file-url', resource.id],
    staleTime: 20 * 60_000,
    queryFn: () => getResourceUrl(resource),
  })

  if (url.isPending) return <LoadingState rows={1} />
  if (url.isError) return <ErrorState error={url.error} onRetry={() => void url.refetch()} />

  const title = pick(resource, 'title')
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap justify-end gap-2">
        <a href={url.data} target="_blank" rel="noopener noreferrer" className={buttonClasses('secondary', 'sm')}>
          <Icon name="external" className="size-4" />
          {t('resource.openNewTab')}
        </a>
      </div>
      {kind === 'pdf' && (
        <iframe src={url.data} title={title} className="h-[70vh] w-full rounded-xl border border-slate-200 dark:border-slate-800" />
      )}
      {kind === 'image' && <img src={url.data} alt={title} className="mx-auto max-h-[70vh] rounded-xl" loading="lazy" />}
      {kind === 'office' &&
        (office ? (
          <iframe
            src={officeViewerUrl(url.data)}
            title={title}
            className="h-[70vh] w-full rounded-xl border border-slate-200 dark:border-slate-800"
          />
        ) : (
          <div className="space-y-3">
            <InlineAlert tone="info">{t('resource.officePreviewNote')}</InlineAlert>
            <Button onClick={() => setOffice(true)}>
              <Icon name="eye" className="size-4" />
              {t('resource.officePreview')}
            </Button>
          </div>
        ))}
      {kind === 'none' && <InlineAlert tone="info">{t('resource.previewUnavailable')}</InlineAlert>}
    </div>
  )
}
