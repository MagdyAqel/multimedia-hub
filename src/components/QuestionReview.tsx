import type { ReactNode } from 'react'
import { useI18n } from '../lib/i18n'
import type { ReviewOption } from '../lib/types'
import { Badge, Icon } from './ui'

interface QuestionReviewProps {
  index?: number
  prompt: string
  imageUrl?: string
  options: ReviewOption[]
  selectedOptionId?: string | null
  explanation?: string | null
  /** When false the answer key is hidden (e.g. unanswered bookmarked questions). */
  revealed?: boolean
  header?: ReactNode
  actions?: ReactNode
}

/** Read-only view of a question with the student's answer and the correct answer. */
export function QuestionReview({
  index,
  prompt,
  imageUrl,
  options,
  selectedOptionId,
  explanation,
  revealed = true,
  header,
  actions,
}: QuestionReviewProps) {
  const { t } = useI18n()
  const correct = options.find((o) => o.is_correct)
  const isRight = revealed && !!selectedOptionId && correct?.id === selectedOptionId
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {index !== undefined && <Badge tone="indigo">#{index}</Badge>}
          {revealed && selectedOptionId !== undefined && (
            <Badge tone={isRight ? 'green' : 'rose'}>
              {isRight ? t('quiz.correct') : selectedOptionId ? t('quiz.incorrect') : t('quiz.notAnswered')}
            </Badge>
          )}
          {header}
        </div>
        {actions}
      </div>
      <p className="mb-4 whitespace-pre-line font-medium text-slate-900 dark:text-white" dir="auto">
        {prompt}
      </p>
      {imageUrl && <img src={imageUrl} alt={t('quiz.questionImage')} loading="lazy" className="mb-4 max-h-80 max-w-full rounded-xl object-contain" />}
      <ul className="space-y-2">
        {options.map((o) => {
          const chosen = o.id === selectedOptionId
          const good = revealed && o.is_correct
          const bad = revealed && chosen && !o.is_correct
          return (
            <li
              key={o.id}
              className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-sm ${
                good
                  ? 'border-emerald-300 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/40'
                  : bad
                    ? 'border-rose-300 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/40'
                    : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <span className="flex-1" dir="auto">
                {o.label}
              </span>
              {chosen && <span className="text-xs font-medium text-slate-600 dark:text-slate-400">{t('quiz.yourAnswer')}</span>}
              {good && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  <Icon name="check" className="size-4" />
                  {t('quiz.correctAnswer')}
                </span>
              )}
              {bad && <Icon name="x" className="size-4 text-rose-600" />}
            </li>
          )
        })}
      </ul>
      {revealed && explanation ? (
        <div className="mt-4 rounded-xl bg-indigo-50 px-4 py-3 text-sm text-indigo-900 dark:bg-indigo-950/50 dark:text-indigo-100">
          <p className="mb-1 font-semibold">{t('quiz.explanation')}</p>
          <p className="whitespace-pre-line" dir="auto">
            {explanation}
          </p>
        </div>
      ) : null}
    </article>
  )
}
