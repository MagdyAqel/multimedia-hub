import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import { useChapters, useCourse, useQuizQuestionCounts, useQuizzes, useResources, useYears } from '../api/catalog'
import { useMyCompletedResources, useMyResourceBookmarks } from '../api/student'
import { FilePreviewDialog } from '../components/FilePreview'
import { QuizCard } from '../components/QuizCard'
import { ResourceItem } from '../components/ResourceItem'
import { Tabs } from '../components/Tabs'
import { Badge, EmptyState, ErrorState, Icon, LoadingState, ProgressBar } from '../components/ui'
import { useAuth } from '../lib/auth'
import { useI18n } from '../lib/i18n'
import type { Resource } from '../lib/types'
import NotFoundPage from './NotFoundPage'

export default function CourseDetailPage() {
  const { courseId } = useParams()
  const { t, pick } = useI18n()
  const { user } = useAuth()
  const course = useCourse(courseId)
  const years = useYears()
  const chapters = useChapters(courseId)
  const resources = useResources({ courseId, limit: 500 }, !!courseId)
  const quizzes = useQuizzes(courseId)
  const counts = useQuizQuestionCounts(quizzes.data?.map((q) => q.id) ?? [])
  const completed = useMyCompletedResources()
  const bookmarks = useMyResourceBookmarks()
  const [tab, setTab] = useState('resources')
  const [preview, setPreview] = useState<Resource | null>(null)

  const { byChapter, exams } = useMemo(() => {
    const list = resources.data ?? []
    const exams = list.filter((r) => r.kind === 'previous_exam')
    const byChapter = new Map<string | null, Resource[]>()
    for (const r of list) {
      if (r.kind === 'previous_exam') continue
      const key = r.chapter_id
      byChapter.set(key, [...(byChapter.get(key) ?? []), r])
    }
    return { byChapter, exams }
  }, [resources.data])

  if (course.isPending) return <LoadingState rows={4} />
  if (course.isError) return <ErrorState error={course.error} onRetry={() => void course.refetch()} />
  if (!course.data) return <NotFoundPage />

  const c = course.data
  const year = years.data?.find((y) => y.id === c.year_id)
  const total = resources.data?.length ?? 0
  const done = resources.data?.filter((r) => completed.data?.has(r.id)).length ?? 0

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

  const listState = resources.isPending ? (
    <LoadingState rows={3} />
  ) : resources.isError ? (
    <ErrorState error={resources.error} onRetry={() => void resources.refetch()} />
  ) : null

  return (
    <div>
      <nav aria-label="breadcrumb" className="mb-4 text-sm text-slate-500">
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
        {user && total > 0 && (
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
          { id: 'resources', label: t('courses.resources'), count: total - exams.length },
          { id: 'exams', label: t('resource.kind.previous_exam'), count: exams.length },
          { id: 'quizzes', label: t('courses.quizzes'), count: quizzes.data?.length },
        ]}
      >
        {tab === 'resources' &&
          (listState ??
            (byChapter.size === 0 ? (
              <EmptyState title={chapters.data?.length ? t('courses.noResources') : t('courses.noChapters')} />
            ) : (
              <div className="space-y-8">
                {[...(chapters.data ?? []), null].map((ch) => {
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
              </div>
            )))}
        {tab === 'exams' &&
          (listState ?? (exams.length ? renderList(exams) : <EmptyState title={t('courses.noResources')} />))}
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
