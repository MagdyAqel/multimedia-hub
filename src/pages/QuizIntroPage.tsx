import { useMutation } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router'
import { useCourse, useQuiz, useQuizQuestionCounts } from '../api/catalog'
import { quizApi } from '../api/quiz'
import { useMyAttempts } from '../api/student'
import { Badge, Button, ButtonLink, Card, ErrorState, Icon, InlineAlert, LoadingState } from '../components/ui'
import { useAuth } from '../lib/auth'
import { describeError } from '../lib/errors'
import { formatDuration, percent } from '../lib/format'
import { useI18n } from '../lib/i18n'
import type { AttemptMode } from '../lib/types'
import NotFoundPage from './NotFoundPage'

export default function QuizIntroPage() {
  const { quizId } = useParams()
  const { t, pick, formatDate } = useI18n()
  const { user } = useAuth()
  const navigate = useNavigate()
  const quiz = useQuiz(quizId)
  const course = useCourse(quiz.data?.course_id)
  const counts = useQuizQuestionCounts(quizId ? [quizId] : [])
  const attempts = useMyAttempts()
  const myAttempts = attempts.data?.filter((a) => a.quiz_id === quizId) ?? []

  const start = useMutation({
    mutationFn: (mode: AttemptMode | 'mistakes') =>
      mode === 'mistakes' ? quizApi.startMistakes(quizId!) : quizApi.start(quizId!, mode),
    onSuccess: (payload) => navigate(`/attempts/${payload.attempt_id}`, { state: { payload } }),
  })

  if (quiz.isPending) return <LoadingState rows={3} />
  if (quiz.isError) return <ErrorState error={quiz.error} onRetry={() => void quiz.refetch()} />
  if (!quiz.data) return <NotFoundPage />
  const q = quiz.data
  const total = counts.data?.[q.id]
  const perAttempt = q.questions_per_attempt && total ? Math.min(q.questions_per_attempt, total) : total
  const hasMistakes = myAttempts.some((a) => a.status !== 'in_progress' && (a.correct_count ?? 0) < (a.question_count ?? 0))

  return (
    <div className="mx-auto min-w-0 max-w-3xl break-words space-y-6">
      {course.data && (
        <Link to={`/courses/${course.data.id}`} className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-indigo-700 dark:text-slate-400">
          <Icon name="chevron" directional className="size-4 rotate-180" />
          {pick(course.data, 'title')}
        </Link>
      )}
      <header>
        <h1 className="text-2xl font-bold sm:text-3xl">{pick(q, 'title')}</h1>
        {q.description && <p className="mt-2 text-slate-600 dark:text-slate-400">{q.description}</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          {perAttempt !== undefined && <Badge tone="indigo">{t('common.questions', { n: perAttempt })}</Badge>}
          <Badge tone="purple">
            <Icon name="clock" className="size-3.5" />
            {q.time_limit_seconds ? <span dir="ltr">{formatDuration(q.time_limit_seconds)}</span> : t('quiz.noTimeLimit')}
          </Badge>
          {q.questions_per_attempt && total && q.questions_per_attempt < total ? (
            <Badge tone="amber">{t('quiz.randomized', { n: q.questions_per_attempt })}</Badge>
          ) : null}
        </div>
      </header>

      {!user ? (
        <Card className="p-6 text-center">
          <ButtonLink to="/login" state={{ from: `/quizzes/${q.id}` }}>
            {t('quiz.signInToStart')}
          </ButtonLink>
        </Card>
      ) : (
        <>
          {start.isError && <InlineAlert>{describeError(start.error, t)}</InlineAlert>}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {q.allow_practice && (
              <Card className="flex min-w-0 flex-col gap-3 p-5">
                <h2 className="flex items-center gap-2 font-semibold">
                  <Icon name="target" className="size-5 text-purple-600" />
                  <span className="min-w-0">{t('quiz.practiceMode')}</span>
                </h2>
                <p className="flex-1 text-sm text-slate-600 dark:text-slate-400">{t('quiz.practiceModeBody')}</p>
                <Button variant="secondary" loading={start.isPending && start.variables === 'practice'} disabled={start.isPending} onClick={() => start.mutate('practice')}>
                  {t('quiz.start')}
                </Button>
              </Card>
            )}
            <Card className="flex min-w-0 flex-col gap-3 p-5">
              <h2 className="flex items-center gap-2 font-semibold">
                <Icon name="clock" className="size-5 text-indigo-600" />
                <span className="min-w-0">{t('quiz.examMode')}</span>
              </h2>
              <p className="flex-1 text-sm text-slate-600 dark:text-slate-400">{t('quiz.examModeBody')}</p>
              <Button loading={start.isPending && start.variables === 'exam'} disabled={start.isPending} onClick={() => start.mutate('exam')}>
                {t('quiz.start')}
              </Button>
            </Card>
          </div>
          {hasMistakes && (
            <Button variant="ghost" onClick={() => start.mutate('mistakes')} disabled={start.isPending}>
              <Icon name="target" className="size-4" />
              {t('quiz.practiceMistakes')}
            </Button>
          )}
          {myAttempts.length > 0 && (
            <section>
              <h2 className="mb-3 font-semibold">{t('dashboard.recent')}</h2>
              <ul className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
                {myAttempts.slice(0, 10).map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                    <Badge tone={a.mode === 'exam' ? 'indigo' : 'purple'}>
                      {a.mode === 'exam' ? t('quiz.examMode') : t('quiz.practiceMode')}
                    </Badge>
                    <span className="text-slate-600 dark:text-slate-400">{formatDate(a.started_at)}</span>
                    <span className="ms-auto">
                      {a.status === 'in_progress' ? (
                        <Link to={`/attempts/${a.id}`} className="font-medium text-indigo-700 hover:underline dark:text-indigo-300">
                          {t('dashboard.resume')}
                        </Link>
                      ) : (
                        <Link to={`/attempts/${a.id}/review`} className="font-medium text-indigo-700 hover:underline dark:text-indigo-300">
                          <span dir="ltr">{percent(a.score, a.max_score)}%</span> · {t('quiz.review')}
                        </Link>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  )
}
