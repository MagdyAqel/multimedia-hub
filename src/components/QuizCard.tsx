import { Link } from 'react-router'
import { formatDuration } from '../lib/format'
import { useI18n } from '../lib/i18n'
import type { Quiz } from '../lib/types'
import { Badge, Icon } from './ui'

export function QuizCard({ quiz, questionCount }: { quiz: Quiz; questionCount?: number }) {
  const { t, pick } = useI18n()
  return (
    <Link
      to={`/quizzes/${quiz.id}`}
      className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-indigo-300 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-700"
    >
      <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-purple-50 text-purple-700 dark:bg-purple-950 dark:text-purple-300">
        <Icon name="quiz" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-medium text-slate-900 dark:text-white">{pick(quiz, 'title')}</p>
        <div className="mt-1 flex flex-wrap gap-2 text-xs text-slate-500 dark:text-slate-400">
          {questionCount !== undefined && <span>{t('common.questions', { n: quiz.questions_per_attempt ?? questionCount })}</span>}
          <span className="inline-flex items-center gap-1">
            <Icon name="clock" className="size-3.5" />
            {quiz.time_limit_seconds ? <span dir="ltr">{formatDuration(quiz.time_limit_seconds)}</span> : t('quiz.noTimeLimit')}
          </span>
          {!quiz.is_published && <Badge tone="slate">{t('common.draft')}</Badge>}
        </div>
      </div>
      <Icon name="chevron" directional className="size-4 text-slate-400" />
    </Link>
  )
}
