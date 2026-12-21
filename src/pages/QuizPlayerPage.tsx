import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router'
import { quizApi, useAttemptQuestionMedia } from '../api/quiz'
import { BookmarkQuestionButton } from '../components/BookmarkQuestionButton'
import { Badge, Button, Dialog, ErrorState, Icon, InlineAlert, LoadingState } from '../components/ui'
import { describeError, errorCode } from '../lib/errors'
import { formatDuration } from '../lib/format'
import { useI18n } from '../lib/i18n'
import { clockOffset, remainingSeconds, timerTone } from '../lib/quizTimer'
import type { AttemptPayload, AttemptQuestion, PracticeFeedback } from '../lib/types'

export default function QuizPlayerPage() {
  const { attemptId } = useParams()
  const location = useLocation()
  const initial = (location.state as { payload?: AttemptPayload } | null)?.payload
  const attempt = useQuery({
    queryKey: ['me', 'attempt', attemptId],
    enabled: !!attemptId,
    initialData: initial?.attempt_id === attemptId ? initial : undefined,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    queryFn: () => quizApi.get(attemptId!),
  })

  if (attempt.isPending) return <LoadingState rows={4} />
  if (attempt.isError) return <ErrorState error={attempt.error} onRetry={() => void attempt.refetch()} />
  if (attempt.data.status !== 'in_progress') return <Navigate to={`/attempts/${attemptId}/review`} replace />
  return <Player payload={attempt.data} fetchedAt={attempt.dataUpdatedAt} />
}

/** Localize the built-in True/False labels. */
function useOptionLabel() {
  const { t } = useI18n()
  return (label: string) => (label === 'True' ? t('quiz.true') : label === 'False' ? t('quiz.false') : label)
}

function Player({ payload, fetchedAt }: { payload: AttemptPayload; fetchedAt: number }) {
  const { t, pick } = useI18n()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const optionLabel = useOptionLabel()
  const isExam = payload.mode === 'exam'
  const questions = payload.questions
  const total = questions.length

  const [index, setIndex] = useState(() => {
    const firstOpen = questions.findIndex((q) => !q.selected_option_id)
    return firstOpen >= 0 ? firstOpen : 0
  })
  const media = useAttemptQuestionMedia(payload.attempt_id, questions[index]?.id)
  const [answers, setAnswers] = useState<Record<string, string>>(() =>
    Object.fromEntries(questions.filter((q) => q.selected_option_id).map((q) => [q.id, q.selected_option_id!])),
  )
  const [feedback, setFeedback] = useState<Record<string, PracticeFeedback>>(() =>
    Object.fromEntries(questions.filter((q) => q.feedback).map((q) => [q.id, q.feedback!])),
  )
  const [pending, setPending] = useState<Record<string, boolean>>({})
  const [error, setError] = useState<string | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [timeUp, setTimeUp] = useState(false)

  // ---- Timer (exam mode) ---------------------------------------------------
  const [offset] = useState(() => clockOffset(payload.server_now, fetchedAt))
  const totalSeconds = payload.deadline_at
    ? Math.round((new Date(payload.deadline_at).getTime() - new Date(payload.started_at).getTime()) / 1000)
    : null
  const [remaining, setRemaining] = useState(() => remainingSeconds(payload.deadline_at, offset))

  const submit = useMutation({
    mutationFn: () => quizApi.submit(payload.attempt_id),
    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: ['me', 'attempt', payload.attempt_id] })
      await queryClient.invalidateQueries({ queryKey: ['me'] })
      navigate(`/attempts/${payload.attempt_id}/review`, { replace: true })
    },
    onError: (e) => setError(describeError(e, t)),
  })
  const submitted = useRef(false)
  // `submit` changes identity on every render; keep the latest in a ref so the
  // countdown interval below is created once and keeps ticking.
  const submitRef = useRef(submit)
  useEffect(() => {
    submitRef.current = submit
  })
  const doSubmit = useCallback(() => {
    if (submitted.current) return
    submitted.current = true
    submitRef.current.mutate(undefined, { onError: () => (submitted.current = false) })
  }, [])

  useEffect(() => {
    if (!payload.deadline_at) return
    const id = window.setInterval(() => {
      const r = remainingSeconds(payload.deadline_at, offset)
      setRemaining(r)
      if (r === 0) {
        window.clearInterval(id)
        setTimeUp(true)
        doSubmit()
      }
    }, 1000)
    return () => window.clearInterval(id)
  }, [payload.deadline_at, offset, doSubmit])

  // ---- Answering -------------------------------------------------------------
  async function choose(question: AttemptQuestion, optionId: string) {
    if (timeUp || submit.isPending) return
    if (!isExam && feedback[question.id]) return
    const previous = answers[question.id]
    setAnswers((a) => ({ ...a, [question.id]: optionId }))
    setPending((p) => ({ ...p, [question.id]: true }))
    setError(null)
    try {
      const res = await quizApi.answer(payload.attempt_id, question.id, optionId)
      if (!isExam && res.correct_option_id) {
        setAnswers((a) => ({ ...a, [question.id]: res.selected_option_id }))
        setFeedback((f) => ({
          ...f,
          [question.id]: {
            is_correct: !!res.is_correct,
            correct_option_id: res.correct_option_id!,
            explanation: res.explanation ?? '',
          },
        }))
      }
    } catch (e) {
      setAnswers((a) => {
        const next = { ...a }
        if (previous) next[question.id] = previous
        else delete next[question.id]
        return next
      })
      setError(describeError(e, t))
      if (errorCode(e) === 'TIME_UP') {
        setTimeUp(true)
        doSubmit()
      }
    } finally {
      setPending((p) => ({ ...p, [question.id]: false }))
    }
  }

  const q = questions[index]
  const answeredCount = Object.keys(answers).length
  const fb = feedback[q.id]
  const tone = timerTone(remaining, totalSeconds)
  const toneCls = {
    normal: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300',
    warning: 'bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
    danger: 'bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300',
  }[tone]

  return (
    <div className="mx-auto max-w-3xl">
      <div className="sticky top-16 z-20 -mx-4 mb-6 border-b border-slate-200 bg-slate-50/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-2xl sm:border dark:border-slate-800 dark:bg-slate-950/95">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="truncate font-semibold">{pick(payload.quiz, 'title')}</h1>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {isExam ? t('quiz.examMode') : t('quiz.practiceMode')} · {t('quiz.answered', { n: answeredCount })} /{' '}
              {total}
            </p>
          </div>
          {remaining !== null && (
            <div
              className={`flex items-center gap-2 rounded-xl px-3 py-1.5 font-mono text-lg font-semibold ${toneCls}`}
              role="timer"
              aria-label={t('quiz.timeLeft')}
            >
              <Icon name="clock" className="size-4" />
              <span dir="ltr" aria-live={tone === 'danger' ? 'assertive' : 'off'}>
                {formatDuration(remaining)}
              </span>
            </div>
          )}
          <Button onClick={() => (isExam ? setConfirmOpen(true) : doSubmit())} loading={submit.isPending} size="sm">
            {isExam ? t('quiz.submit') : t('quiz.finish')}
          </Button>
        </div>
      </div>

      {timeUp && (
        <div className="mb-4">
          <InlineAlert tone="info">{t('quiz.timeUp')}</InlineAlert>
        </div>
      )}
      {error && (
        <div className="mb-4">
          <InlineAlert>{error}</InlineAlert>
        </div>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-slate-900" aria-labelledby="q-legend">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Badge tone="indigo">{t('quiz.question', { n: index + 1, total })}</Badge>
            <Badge>{t('common.points', { n: q.points })}</Badge>
            {pending[q.id] && <span className="text-xs text-slate-600 dark:text-slate-400">{t('quiz.saving')}</span>}
            {isExam && !pending[q.id] && answers[q.id] && <span className="text-xs text-emerald-700 dark:text-emerald-300">{t('quiz.saved')}</span>}
          </div>
          <BookmarkQuestionButton key={q.id} questionId={q.id} initial={q.bookmarked} />
        </div>
        <fieldset>
          <legend id="q-legend" className="mb-4 whitespace-pre-line text-lg font-medium" dir="auto">
            {q.prompt}
          </legend>
          {media.data?.[questions[index]?.id] && (
            <img src={media.data[questions[index].id]} alt={t('quiz.questionImage')} className="mb-4 max-h-80 max-w-full rounded-xl object-contain" />
          )}
          {media.isError && <InlineAlert>{t('error.QUESTION_MEDIA_UNAVAILABLE')}</InlineAlert>}

          <div className="space-y-2.5">
            {q.options.map((o) => {
              const selected = answers[q.id] === o.id
              const showGood = fb && fb.correct_option_id === o.id
              const showBad = fb && selected && !fb.is_correct
              const locked = (!isExam && !!fb) || timeUp
              return (
                <label
                  key={o.id}
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 px-4 py-3 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-indigo-500 ${
                    showGood
                      ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40'
                      : showBad
                        ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/40'
                        : selected
                          ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/50'
                          : 'border-slate-200 hover:border-indigo-300 dark:border-slate-700 dark:hover:border-indigo-700'
                  } ${locked ? 'cursor-default' : ''}`}
                >
                  <input
                    type="radio"
                    name={`q-${q.id}`}
                    value={o.id}
                    checked={selected}
                    disabled={locked}
                    onChange={() => void choose(q, o.id)}
                    className="size-4 accent-indigo-600"
                  />
                  <span className="flex-1" dir="auto">
                    {optionLabel(o.label)}
                  </span>
                  {showGood && <Icon name="check" className="size-5 text-emerald-600" />}
                  {showBad && <Icon name="x" className="size-5 text-rose-600" />}
                </label>
              )
            })}
          </div>
        </fieldset>

        {fb && (
          <div
            role="status"
            className={`mt-5 rounded-xl px-4 py-3 text-sm ${
              fb.is_correct
                ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-100'
                : 'bg-rose-50 text-rose-900 dark:bg-rose-950/50 dark:text-rose-100'
            }`}
          >
            <p className="font-semibold">{fb.is_correct ? t('quiz.correct') : t('quiz.incorrect')}</p>
            {fb.explanation && (
              <p className="mt-1 whitespace-pre-line" dir="auto">
                <span className="font-medium">{t('quiz.explanation')}: </span>
                {fb.explanation}
              </p>
            )}
          </div>
        )}

        <div className="mt-6 flex items-center justify-between gap-2">
          <Button variant="secondary" disabled={index === 0} onClick={() => setIndex((i) => i - 1)}>
            <Icon name="chevron" directional className="size-4 rotate-180" />
            {t('quiz.previous')}
          </Button>
          {index < total - 1 ? (
            <Button variant="secondary" onClick={() => setIndex((i) => i + 1)}>
              {t('quiz.next')}
              <Icon name="chevron" directional className="size-4" />
            </Button>
          ) : (
            <Button onClick={() => (isExam ? setConfirmOpen(true) : doSubmit())} loading={submit.isPending}>
              {isExam ? t('quiz.submit') : t('quiz.finish')}
            </Button>
          )}
        </div>
      </section>

      <nav aria-label={t('quiz.questionNav')} className="mt-6">
        <ol className="flex flex-wrap gap-2">
          {questions.map((qq, i) => {
            const f = feedback[qq.id]
            const state = f ? (f.is_correct ? 'good' : 'bad') : answers[qq.id] ? 'answered' : 'open'
            const cls = {
              good: 'bg-emerald-500 text-white',
              bad: 'bg-rose-500 text-white',
              answered: 'bg-indigo-600 text-white dark:bg-indigo-500',
              open: 'bg-white text-slate-700 ring-1 ring-slate-300 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700',
            }[state]
            return (
              <li key={qq.id}>
                <button
                  type="button"
                  onClick={() => setIndex(i)}
                  aria-current={i === index ? 'step' : undefined}
                  aria-label={t('quiz.question', { n: i + 1, total })}
                  className={`size-10 rounded-xl text-sm font-semibold ${cls} ${i === index ? 'outline-2 outline-offset-2 outline-purple-500' : ''}`}
                >
                  {i + 1}
                </button>
              </li>
            )
          })}
        </ol>
      </nav>

      <Dialog open={confirmOpen} onClose={() => setConfirmOpen(false)} title={t('quiz.submit')}>
        <p>{t('quiz.submitConfirm', { answered: answeredCount, total })}</p>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setConfirmOpen(false)}>
            {t('common.cancel')}
          </Button>
          <Button
            loading={submit.isPending}
            onClick={() => {
              setConfirmOpen(false)
              doSubmit()
            }}
          >
            {t('quiz.submit')}
          </Button>
        </div>
      </Dialog>
    </div>
  )
}
