import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import { useChapters, useCourse, useQuizQuestionCounts, useQuizzes, useResourcePages, useYears } from '../api/catalog'
import { useMyCompletedResources, useMyCourseCompletionCount, useMyResourceBookmarks } from '../api/student'
import { FilePreviewDialog } from '../components/FilePreview'
import { LoadMoreResources } from '../components/LoadMoreResources'
import { QuizCard } from '../components/QuizCard'
import { ResourceItem } from '../components/ResourceItem'
import { Tabs } from '../components/Tabs'
import { Badge, EmptyState, ErrorState, Field, Icon, LoadingState, ProgressBar, Select } from '../components/ui'
import { useAuth } from '../lib/auth'
import { useI18n } from '../lib/i18n'
import type { Resource, ResourceKind } from '../lib/types'
import NotFoundPage from './NotFoundPage'

const CONTENT_KINDS = ['lecture', 'summary', 'other'] as const satisfies readonly ResourceKind[]

export default function CourseDetailPage() {
  const { courseId } = useParams()
  const { t, pick } = useI18n()
  const { user } = useAuth()
  const course = useCourse(courseId)
  const years = useYears()
  const chapters = useChapters(courseId)
  const resources = useResourcePages({ courseId, excludeKind: 'previous_exam' }, !!courseId)
  const examResources = useResourcePages({ courseId, kind: 'previous_exam' }, !!courseId)
  const completionCount = useMyCourseCompletionCount(courseId)
  const quizzes = useQuizzes(courseId)
  const counts = useQuizQuestionCounts(quizzes.data?.map((q) => q.id) ?? [])
  const completed = useMyCompletedResources()
  const bookmarks = useMyResourceBookmarks()
  const [tab, setTab] = useState('resources')
  const [preview, setPreview] = useState<Resource | null>(null)

  const [kind, setKind] = useState<ResourceKind | null>(null)
  const filteredResources = useResourcePages({ courseId, kind }, !!courseId && kind !== null && tab === 'resources')
  const displayedResources = kind ? filteredResources : resources

  const byChapter = useMemo(() => {
    const groups = new Map<string | null, Resource[]>()
    for (const { rows } of displayedResources.data?.pages ?? []) {
      for (const resource of rows) {
        const key = resource.chapter_id
        const group = groups.get(key)
        if (group) group.push(resource)
        else groups.set(key, [resource])
      }
    }
    return groups
  }, [displayedResources.data])
  const exams = examResources.data?.pages.flatMap((page) => page.rows) ?? []

  if (course.isPending) return <LoadingState rows={4} />
  if (course.isError) return <ErrorState error={course.error} onRetry={() => void course.refetch()} />
  if (!course.data) return <NotFoundPage />

  const c = course.data
  const year = years.data?.find((y) => y.id === c.year_id)
  const resourceCount = resources.data?.pages[0]?.count ?? undefined
  const examCount = examResources.data?.pages[0]?.count ?? undefined
  const total = (resourceCount ?? 0) + (examCount ?? 0)
  const done = completionCount.data ?? 0

  const renderList = (list: Resource[]) => (
    <ul className="space-y-3">
      {list.map((r) => (
        <ResourceItem
          key={r.id}
          resource={r}
          done={completed.data?.has(r.id)}
          bookmarked={bookmarks.data?.has(r.id)}
          onPreview={setPreview}
        />
      ))}
    </ul>
  )

  const listState = (query: typeof resources) => query.isPending ? (
    <LoadingState rows={3} />
  ) : query.isError && !query.data ? (
    <ErrorState error={query.error} onRetry={() => void query.refetch()} />
  ) : null

  return (
    <div>
      <nav aria-label="breadcrumb" className="mb-4 text-sm text-slate-600 dark:text-slate-400">
        <Link to="/courses" className="inline-flex items-center gap-1 hover:text-indigo-700 dark:hover:text-indigo-300">
          <Icon name="chevron" directional className="size-4 rotate-180" />
          {t('nav.courses')}
        </Link>
      </nav>
      <header className="mb-8 rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-indigo-50 px-2 py-0.5 font-mono text-sm font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300" dir="ltr">
            {c.code}
          </span>
          {year && <Badge tone="indigo">{pick(year, 'name')}</Badge>}
          <Badge tone="purple">{c.semester === 3 ? t('courses.summerSemester') : t('courses.semesterN', { n: c.semester })}</Badge>
          {c.is_demo && <Badge tone="amber">{t('common.demo')}</Badge>}
          {!c.is_published && <Badge>{t('common.draft')}</Badge>}
        </div>
        <h1 className="mt-3 text-2xl font-bold sm:text-3xl">{pick(c, 'title')}</h1>
        <p className="mt-2 max-w-3xl text-slate-600 dark:text-slate-400">{pick(c, 'description')}</p>
        {user && completionCount.isSuccess && resourceCount != null && examCount != null && total > 0 && (
          <div className="mt-5 max-w-md space-y-1.5">
            <p className="text-sm text-slate-600 dark:text-slate-400">{t('courses.progress', { done, total })}</p>
            <ProgressBar value={(done / total) * 100} label={t('courses.progress', { done, total })} />
          </div>
        )}
      </header>

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'resources', label: t('courses.resources'), count: resourceCount },
          { id: 'exams', label: t('resource.kind.previous_exam'), count: examCount },
          { id: 'quizzes', label: t('courses.quizzes'), count: quizzes.data?.length },
        ]}
      >
        {tab === 'resources' && (
          <>
            <div className="mb-5 max-w-xs">
              <Field label={t('search.type')}>
                {(props) => (
                  <Select
                    {...props}
                    value={kind ?? ''}
                    onChange={(event) => setKind(CONTENT_KINDS.find((item) => item === event.target.value) ?? null)}
                  >
                    <option value="">{t('common.all')}</option>
                    {CONTENT_KINDS.map((item) => (
                      <option key={item} value={item}>{t(`resource.kind.${item}`)}</option>
                    ))}
                  </Select>
                )}
              </Field>
            </div>
            <div aria-live="polite" aria-busy={displayedResources.isFetching || chapters.isPending}>
              {listState(displayedResources) ?? (
                chapters.isPending ? <LoadingState rows={3} /> :
                chapters.isError ? <ErrorState error={chapters.error} onRetry={() => void chapters.refetch()} /> :
                byChapter.size === 0 ? (
                  <EmptyState title={kind ? t('courses.noMaterialsOfType') : t('courses.noResources')} />
                ) : (
                  <div className="space-y-8">
                    {[...chapters.data, null].map((ch) => {
                      const list = byChapter.get(ch?.id ?? null)
                      if (!list?.length) return null
                      return (
                        <section key={ch?.id ?? 'general'} aria-labelledby={`ch-${ch?.id ?? 'general'}`}>
                          <h2 id={`ch-${ch?.id ?? 'general'}`} className="mb-3 text-lg font-semibold">
                            {ch ? pick(ch, 'title') : t('courses.general')}
                          </h2>
                          {renderList(list)}
                        </section>
                      )
                    })}
                    <LoadMoreResources {...displayedResources} />
                  </div>
                )
              )}
            </div>
          </>
        )}
        {tab === 'exams' &&
          (listState(examResources) ?? (exams.length ? (
            <>
              {renderList(exams)}
              <LoadMoreResources {...examResources} />
            </>
          ) : <EmptyState title={t('courses.noResources')} />))}
        {tab === 'quizzes' &&
          (quizzes.isPending ? (
            <LoadingState rows={2} />
          ) : quizzes.isError ? (
            <ErrorState error={quizzes.error} onRetry={() => void quizzes.refetch()} />
          ) : quizzes.data.length === 0 ? (
            <EmptyState icon="quiz" title={t('courses.noQuizzes')} />
          ) : (
            <ul className="grid gap-3 md:grid-cols-2">
              {quizzes.data.map((q) => (
                <li key={q.id}>
                  <QuizCard quiz={q} questionCount={counts.data?.[q.id]} />
                </li>
              ))}
            </ul>
          ))}
      </Tabs>
      <FilePreviewDialog resource={preview} onClose={() => setPreview(null)} />
    </div>
  )
}
