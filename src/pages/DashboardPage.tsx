import { useMemo } from 'react'
import { Link } from 'react-router'
import { useCourses } from '../api/catalog'
import { useMyAttempts, useMyProgress } from '../api/student'
import { ScoreTrend } from '../components/ScoreTrend'
import { Badge, Card, EmptyState, ErrorState, Icon, LoadingState, PageHeader, ProgressBar, type IconName } from '../components/ui'
import { useAuth } from '../lib/auth'
import { percent } from '../lib/format'
import { useI18n } from '../lib/i18n'
import { computeStudentStats, rankCourseProgress } from '../lib/stats'

function StatTile({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  return (
    <Card className="flex items-center gap-4 p-5">
      <span className="rounded-xl bg-indigo-50 p-3 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
        <Icon name={icon} />
      </span>
      <div>
        <p className="text-sm text-slate-600 dark:text-slate-400">{label}</p>
        <p className="text-2xl font-bold" dir="ltr">
          {value}
        </p>
      </div>
    </Card>
  )
}

export default function DashboardPage() {
  const { t, pick, formatDate } = useI18n()
  const { profile, user } = useAuth()
  const attempts = useMyAttempts()
  const progressQuery = useMyProgress()
  const courses = useCourses()

  const stats = useMemo(() => computeStudentStats(attempts.data ?? []), [attempts.data])
  const progress = useMemo(() => rankCourseProgress(progressQuery.data ?? []), [progressQuery.data])
  const completed = progressQuery.data?.reduce((sum, row) => sum + row.done, 0)

  const name = profile?.full_name || user?.email || ''
  if (attempts.isPending) return <LoadingState rows={4} />
  if (attempts.isError) return <ErrorState error={attempts.error} onRetry={() => void attempts.refetch()} />

  const graded = (attempts.data ?? []).filter((a) => a.status !== 'in_progress')

  return (
    <div className="space-y-8">
      <PageHeader title={t('dashboard.title')} subtitle={t('dashboard.welcome', { name })} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile icon="quiz" label={t('dashboard.attempts')} value={String(stats.attempts)} />
        <StatTile icon="chart" label={t('dashboard.average')} value={`${stats.averagePercent}%`} />
        <StatTile icon="target" label={t('dashboard.best')} value={`${stats.bestPercent}%`} />
        <StatTile icon="check" label={t('dashboard.completed')} value={completed == null ? '—' : String(completed)} />
      </div>

      {stats.inProgress.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-semibold">{t('dashboard.inProgress')}</h2>
          <ul className="grid gap-3 md:grid-cols-2">
            {stats.inProgress.map((a) => {
              const quiz = attempts.data?.find((x) => x.id === a.id)?.quizzes
              return (
                <li key={a.id}>
                  <Link to={`/attempts/${a.id}`} className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 hover:shadow-sm dark:border-amber-900 dark:bg-amber-950/30">
                    <Icon name="clock" className="text-amber-700" />
                    <span className="flex-1 font-medium">{quiz ? pick(quiz, 'title') : ''}</span>
                    <span className="text-sm font-medium text-indigo-700 dark:text-indigo-300">{t('dashboard.resume')}</span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="min-w-0 p-5">
          {stats.trend.length ? (
            <ScoreTrend points={stats.trend} title={t('dashboard.trend')} />
          ) : (
            <EmptyState icon="chart" title={t('dashboard.noAttempts')} />
          )}
        </Card>
        <Card className="min-w-0 p-5">
          <h2 className="mb-4 font-semibold">{t('dashboard.byCourse')}</h2>
          {progressQuery.isPending ? (
            <LoadingState rows={2} />
          ) : progressQuery.isError ? (
            <ErrorState error={progressQuery.error} onRetry={() => void progressQuery.refetch()} />
          ) : progress.length === 0 ? (
            <p className="text-sm text-slate-600 dark:text-slate-400">{t('dashboard.noProgress')}</p>
          ) : (
            <ul className="space-y-4">
              {progress.map((p) => {
                const c = courses.data?.find((x) => x.id === p.course_id)
                const label = c ? `${c.code} · ${pick(c, 'title')}` : p.course_id
                return (
                  <li key={p.course_id}>
                    <div className="mb-1 flex justify-between gap-2 text-sm">
                      <Link to={`/courses/${p.course_id}`} className="truncate font-medium hover:underline">
                        {label}
                      </Link>
                      <span className="shrink-0 text-slate-600 dark:text-slate-400">{t('common.of', { a: p.done, b: p.total })}</span>
                    </div>
                    <ProgressBar value={p.percent} label={label} />
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      </div>

      <section>
        <h2 className="mb-3 text-lg font-semibold">{t('dashboard.recent')}</h2>
        {graded.length === 0 ? (
          <EmptyState icon="quiz" title={t('dashboard.noAttempts')}>
            <Link to="/courses" className="text-sm font-medium text-indigo-700 hover:underline dark:text-indigo-300">
              {t('home.browse')}
            </Link>
          </EmptyState>
        ) : (
          <div className="relative overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-600 dark:bg-slate-800/50 dark:text-slate-300">
                <tr>
                  <th scope="col" className="px-4 py-3 text-start font-medium">{t('courses.quizzes')}</th>
                  <th scope="col" className="px-4 py-3 text-start font-medium">{t('admin.kind')}</th>
                  <th scope="col" className="px-4 py-3 text-start font-medium">{t('quiz.score')}</th>
                  <th scope="col" className="px-4 py-3 text-start font-medium">{t('admin.joined')}</th>
                  <th scope="col" className="px-4 py-3"><span className="sr-only">{t('quiz.review')}</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {graded.slice(0, 15).map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-3 font-medium">{a.quizzes ? pick(a.quizzes, 'title') : '—'}</td>
                    <td className="px-4 py-3">
                      <Badge tone={a.mode === 'exam' ? 'indigo' : 'purple'}>
                        {a.mode === 'exam' ? t('quiz.examMode') : t('quiz.practiceMode')}
                      </Badge>
                    </td>
                    <td className="px-4 py-3" dir="ltr">{percent(a.score, a.max_score)}%</td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-400">{formatDate(a.submitted_at ?? a.started_at)}</td>
                    <td className="px-4 py-3 text-end">
                      <Link to={`/attempts/${a.id}/review`} className="font-medium text-indigo-700 hover:underline dark:text-indigo-300">
                        {t('quiz.review')}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
