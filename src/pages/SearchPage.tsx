import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useCourses, useResourcePages } from '../api/catalog'
import { useMyCompletedResources, useMyResourceBookmarks } from '../api/student'
import { FilePreviewDialog } from '../components/FilePreview'
import { LoadMoreResources } from '../components/LoadMoreResources'
import { ResourceItem } from '../components/ResourceItem'
import { EmptyState, ErrorState, Field, Icon, Input, LoadingState, PageHeader, Select } from '../components/ui'
import { useI18n, type TranslationKey } from '../lib/i18n'
import type { Resource, ResourceKind } from '../lib/types'

const KINDS: ResourceKind[] = ['lecture', 'summary', 'previous_exam', 'other']

export default function SearchPage() {
  const { t, pick } = useI18n()
  const [params, setParams] = useSearchParams()
  const [text, setText] = useState(params.get('q') ?? '')
  const q = params.get('q') ?? ''
  const kind = (params.get('kind') as ResourceKind | null) || null
  const courseId = params.get('course') || undefined
  const courses = useCourses()
  const results = useResourcePages({ search: q, kind, courseId })
  const rows = results.data?.pages.flatMap((page) => page.rows) ?? []
  const completed = useMyCompletedResources()
  const bookmarks = useMyResourceBookmarks()
  const [preview, setPreview] = useState<Resource | null>(null)

  // Debounce typing to save bandwidth.
  useEffect(() => {
    const id = window.setTimeout(() => {
      if (text === q) return
      const next = new URLSearchParams(params)
      if (text.trim()) next.set('q', text.trim())
      else next.delete('q')
      setParams(next, { replace: true })
    }, 350)
    return () => window.clearTimeout(id)
  }, [text, q, params, setParams])

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }

  return (
    <div>
      <PageHeader title={t('search.title')} />
      <form role="search" onSubmit={(e) => e.preventDefault()} className="mb-6 grid gap-4 md:grid-cols-[2fr_1fr_1fr]">
        <Field label={t('search.label')}>
          {(p) => (
            <div className="relative">
              <Icon name="search" className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input {...p} type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder={t('search.placeholder')} className="ps-9" />
            </div>
          )}
        </Field>
        <Field label={t('search.type')}>
          {(p) => (
            <Select {...p} value={kind ?? ''} onChange={(e) => setParam('kind', e.target.value)}>
              <option value="">{t('common.all')}</option>
              {KINDS.map((k) => (
                <option key={k} value={k}>
                  {t(`resource.kind.${k}` as TranslationKey)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label={t('search.course')}>
          {(p) => (
            <Select {...p} value={courseId ?? ''} onChange={(e) => setParam('course', e.target.value)}>
              <option value="">{t('common.all')}</option>
              {courses.data?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {pick(c, 'title')}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </form>

      <div aria-live="polite" aria-busy={results.isFetching}>
        {results.isPending ? (
          <LoadingState rows={4} />
        ) : results.isError && !results.data ? (
          <ErrorState error={results.error} onRetry={() => void results.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState icon="search" title={t('search.empty')} />
        ) : (
          <>
            <p className="mb-3 text-sm text-slate-600 dark:text-slate-400">{t('search.results', { n: results.data?.pages[0]?.count ?? rows.length })}</p>
            <ul className="space-y-3">
              {rows.map((r) => (
                <ResourceItem
                  key={r.id}
                  resource={r}
                  courseLabel={r.courses ? `${r.courses.code} · ${pick(r.courses, 'title')}` : undefined}
                  done={completed.data?.has(r.id)}
                  bookmarked={bookmarks.data?.has(r.id)}
                  onPreview={setPreview}
                />
              ))}
            </ul>
            <LoadMoreResources {...results} />
          </>
        )}
      </div>
      <FilePreviewDialog resource={preview} onClose={() => setPreview(null)} />
    </div>
  )
}
