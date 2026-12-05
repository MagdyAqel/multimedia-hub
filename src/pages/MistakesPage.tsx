import { Link } from 'react-router'
import { useIncorrectAnswers } from '../api/student'
import { QuestionReview } from '../components/QuestionReview'
import { EmptyState, ErrorState, LoadingState, PageHeader } from '../components/ui'
import { useI18n } from '../lib/i18n'

export default function MistakesPage() {
  const { t, pick } = useI18n()
  const items = useIncorrectAnswers()
  const tf = (l: string) => (l === 'True' ? t('quiz.true') : l === 'False' ? t('quiz.false') : l)
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={t('mistakes.title')} subtitle={t('mistakes.subtitle')} />
      {items.isPending ? (
        <LoadingState rows={3} />
      ) : items.isError ? (
        <ErrorState error={items.error} onRetry={() => void items.refetch()} />
      ) : items.data.length === 0 ? (
        <EmptyState icon="check" title={t('mistakes.empty')} />
      ) : (
        <div className="space-y-4">
          {items.data.map((q) => (
            <QuestionReview
              key={q.id}
              prompt={q.prompt}
              options={q.options.map((o) => ({ ...o, label: tf(o.label) }))}
              selectedOptionId={q.selected_option_id}
              explanation={q.explanation}
              header={
                <Link to={`/quizzes/${q.quiz_id}`} className="text-xs font-medium text-indigo-700 hover:underline dark:text-indigo-300">
                  {pick(q.quiz, 'title')}
                </Link>
              }
            />
          ))}
        </div>
      )}
    </div>
  )
}
