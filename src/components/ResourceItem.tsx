import { useState } from 'react'
import { Link } from 'react-router'
import { getResourceUrl } from '../api/catalog'
import { useToggleResourceBookmark, useToggleResourceDone } from '../api/student'
import { useAuth } from '../lib/auth'
import { describeError } from '../lib/errors'
import { fileBadge, previewKind } from '../lib/files'
import { formatBytes } from '../lib/format'
import { useI18n, type TranslationKey } from '../lib/i18n'
import type { Resource } from '../lib/types'
import { Badge, Button, Icon } from './ui'

interface ResourceItemProps {
  resource: Resource
  courseLabel?: string
  done?: boolean
  bookmarked?: boolean
  onPreview: (r: Resource) => void
}

export function ResourceItem({ resource, courseLabel, done, bookmarked, onPreview }: ResourceItemProps) {
  const { t, pick } = useI18n()
  const { user } = useAuth()
  const toggleDone = useToggleResourceDone()
  const toggleBookmark = useToggleResourceBookmark()
  const [downloading, setDownloading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const needsLogin = !!resource.file_path && !user
  const canPreview = previewKind(resource.mime_type, resource.file_name ?? resource.external_url) !== 'none'

  const markDone = () => {
    if (user && !done) toggleDone.mutate({ id: resource.id, on: true })
  }

  async function download() {
    setDownloading(true)
    setError(null)
    try {
      const url = await getResourceUrl(resource, { download: true })
      const a = document.createElement('a')
      a.href = url
      a.download = resource.file_name ?? ''
      a.rel = 'noopener'
      document.body.appendChild(a)
      a.click()
      a.remove()
      markDone()
    } catch (e) {
      setError(describeError(e, t))
    } finally {
      setDownloading(false)
    }
  }

  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-xs font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300" aria-hidden="true">
          {fileBadge(resource.mime_type, resource.file_name ?? resource.external_url)}
        </span>
        <div className="min-w-0">
          <p className="font-medium text-slate-900 dark:text-white">{pick(resource, 'title')}</p>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Badge tone="purple">{t(`resource.kind.${resource.kind}` as TranslationKey)}</Badge>
            {resource.exam_year && <span>{t('resource.examYear', { year: resource.exam_year })}</span>}
            {courseLabel && (
              <Link to={`/courses/${resource.course_id}`} className="underline-offset-2 hover:underline">
                {courseLabel}
              </Link>
            )}
            {resource.file_size ? <span dir="ltr">{formatBytes(resource.file_size)}</span> : null}
            {!resource.is_published && <Badge tone="slate">{t('common.draft')}</Badge>}
            {done && (
              <Badge tone="green">
                <Icon name="check" className="size-3" />
                {t('resource.done')}
              </Badge>
            )}
          </div>
          {error && (
            <p role="alert" className="mt-1 text-xs text-rose-600">
              {error}
            </p>
          )}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {needsLogin ? (
          <Link to="/login" className="text-sm font-medium text-indigo-700 underline-offset-2 hover:underline dark:text-indigo-300">
            {t('resource.signInToOpen')}
          </Link>
        ) : (
          <>
            {canPreview && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  onPreview(resource)
                  markDone()
                }}
              >
                <Icon name="eye" className="size-4" />
                {t('resource.preview')}
              </Button>
            )}
            <Button variant="secondary" size="sm" onClick={() => void download()} loading={downloading}>
              {!downloading && <Icon name="download" className="size-4" />}
              {t('resource.download')}
            </Button>
          </>
        )}
        {user && (
          <>
            <Button
              variant="ghost"
              size="sm"
              aria-pressed={!!done}
              onClick={() => toggleDone.mutate({ id: resource.id, on: !done })}
              title={t('resource.markDone')}
              aria-label={t('resource.markDone')}
            >
              <Icon name="check" className={`size-4 ${done ? 'text-emerald-600' : ''}`} />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              aria-pressed={!!bookmarked}
              onClick={() => toggleBookmark.mutate({ id: resource.id, on: !bookmarked })}
              aria-label={bookmarked ? t('resource.unbookmark') : t('resource.bookmark')}
              title={bookmarked ? t('resource.unbookmark') : t('resource.bookmark')}
            >
              <Icon name="bookmark" filled={bookmarked} className={`size-4 ${bookmarked ? 'text-purple-600' : ''}`} />
            </Button>
          </>
        )}
      </div>
    </li>
  )
}
