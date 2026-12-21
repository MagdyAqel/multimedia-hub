import { useMutation, useQuery } from '@tanstack/react-query'
import { useNavigate, useParams } from 'react-router'
import { quizApi, useAttemptQuestionMedia } from '../api/quiz'
import { BookmarkQuestionButton } from '../components/BookmarkQuestionButton'
import { QuestionReview } from '../components/QuestionReview'
import { Badge, Button, ButtonLink, Card, ErrorState, Icon, InlineAlert, LoadingState } from '../components/ui'
import { describeError } from '../lib/errors'
import { percent } from '../lib/format'
import { useI18n } from '../lib/i18n'

function ScoreRing({ value }: { value: number }) {
  const r = 52
  const c = 2 * Math.PI * r
  return (
    <svg viewBox="0 0 120 120" className="size-32" role="img" aria-label={`${value}%`}>
      <circle cx="60" cy="60" r={r} fill="none" strokeWidth="12" className="stroke-slate-200 dark:stroke-slate-800" />
      <circle
        cx="60"
        cy="60"
        r={r}
        fill="none"
        strokeWidth="12"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c - (value / 100) * c}
        transform="rotate(-90 60 60)"
        className={value >= 50 ? 'stroke-indigo-600 dark:stroke-indigo-400' : 'stroke-rose-500'}
      />
      <text x="60" y="68" textAnchor="middle" className="fill-slate-900 text-2xl font-bold dark:fill-white">
        {value}%
      </text>
    </svg>
  )
}

export default function AttemptReviewPage() {
  const { attemptId } = useParams()
  const { t, pick } = useI18n()
  const navigate = useNavigate()
  const review = useQuery({
    queryKey: ['me', 'review', attemptId],
    enabled: !!attemptId,
    staleTime: Infinity,
    queryFn: () => quizApi.review(attemptId!),
  })
  const media = useAttemptQuestionMedia(review.data?.attempt_id)
  const mistakes = useMutation({
    mutationFn: (quizId: string) => quizApi.startMistakes(quizId),
    onSuccess: (payload) => navigate(`/attempts/${payload.attempt_id}`, { state: { payload } }),
  })

  if (review.isPending) return <LoadingState rows={4} />
  if (review.isError) return <ErrorState error={review.error} onRetry={() => void review.refetch()} />
  const r = review.data
  const pct = percent(r.score, r.max_score)
  const wrong = r.questions.filter((q) => !q.is_correct).length

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Card className="flex flex-col items-center gap-6 p-6 sm:flex-row">
        <ScoreRing value={pct} />
        <div className="flex-1 space-y-2 text-center sm:text-start">
          <p className="text-sm text-slate-600 dark:text-slate-400">{t('quiz.result')}</p>
          <h1 className="text-2xl font-bold">{pick(r.quiz, 'title')}</h1>
          <div className="flex flex-wrap justify-center gap-2 sm:justify-start">
            <Badge tone="indigo">
              {t('quiz.score')}: <span dir="ltr">{r.score} / {r.max_score}</span>
            </Badge>
            <Badge tone="green">{t('quiz.correctCount', { n: r.correct_count, total: r.question_count })}</Badge>
            <Badge tone={r.mode === 'exam' ? 'purple' : 'slate'}>{r.mode === 'exam' ? t('quiz.examMode') : t('quiz.practiceMode')}</Badge>
            {r.status === 'expired' && <Badge tone="amber">{t('quiz.expired')}</Badge>}
          </div>
          <div className="flex flex-wrap justify-center gap-2 pt-2 sm:justify-start">
            <ButtonLink to={`/quizzes/${r.quiz_id}`} size="sm">
              {t('quiz.tryAgain')}
            </ButtonLink>
            {wrong > 0 && (
              <Button variant="secondary" size="sm" loading={mistakes.isPending} onClick={() => mistakes.mutate(r.quiz_id)}>
                <Icon name="target" className="size-4" />
                {t('quiz.practiceMistakes')}
              </Button>
            )}
            <ButtonLink to={`/courses/${r.course_id}`} variant="ghost" size="sm">
              {t('quiz.backToCourse')}
            </ButtonLink>
          </div>
        </div>
      </Card>
      {mistakes.isError && <InlineAlert>{describeError(mistakes.error, t)}</InlineAlert>}

      <section aria-labelledby="review-heading" className="space-y-4">
        <h2 id="review-heading" className="text-xl font-bold">
          {t('quiz.review')}
        </h2>
        {media.isError && <InlineAlert>{t('error.QUESTION_MEDIA_UNAVAILABLE')}</InlineAlert>}
        {r.questions.map((q, i) => (
          <QuestionReview
            key={q.id}
            index={i + 1}
            prompt={q.prompt}
            imageUrl={media.data?.[q.id]}
            options={q.options.map((o) => ({ ...o, label: o.label === 'True' ? t('quiz.true') : o.label === 'False' ? t('quiz.false') : o.label }))}
            selectedOptionId={q.selected_option_id}
            explanation={q.explanation}
            actions={<BookmarkQuestionButton questionId={q.id} initial={q.bookmarked} />}
          />
        ))}
      </section>
    </div>
  )
}
