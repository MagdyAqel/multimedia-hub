import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useAdminQuizzes } from '../../api/admin'
import { useCourses } from '../../api/catalog'
import { Badge, Button, Dialog, EmptyState, ErrorState, Icon, LoadingState } from '../../components/ui'
import { formatDuration } from '../../lib/format'
import { useI18n } from '../../lib/i18n'
import { QuizForm } from './forms'

export default function AdminQuizzesPage() {
  const { t, pick } = useI18n()
  const quizzes = useAdminQuizzes()
  const courses = useCourses()
  const navigate = useNavigate()
  const [creating, setCreating] = useState(false)

  return (
    <div>
      <div className="mb-4 flex justify-end">
        <Button onClick={() => setCreating(true)} disabled={!courses.data?.length}>
          <Icon name="plus" className="size-4" />
          {t('admin.newQuiz')}
        </Button>
      </div>
      {quizzes.isPending ? (
        <LoadingState rows={4} />
      ) : quizzes.isError ? (
        <ErrorState error={quizzes.error} onRetry={() => void quizzes.refetch()} />
      ) : quizzes.data.length === 0 ? (
        <EmptyState icon="quiz" title={t('admin.noQuizzes')} />
      ) : (
        <ul className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
          {quizzes.data.map((q) => (
            <li key={q.id}>
              <Link to={`/admin/quizzes/${q.id}`} className="flex flex-wrap items-center gap-3 px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                <span className="flex-1">
                  <span className="block font-medium">{pick(q, 'title')}</span>
                  <span className="text-xs text-slate-500">
                    {q.courses ? `${q.courses.code} · ${pick(q.courses, 'title')}` : ''}
                  </span>
                </span>
                <span className="text-xs text-slate-500" dir="ltr">
                  {q.time_limit_seconds ? formatDuration(q.time_limit_seconds) : '∞'}
                </span>
                <Badge tone={q.is_published ? 'green' : 'slate'}>{q.is_published ? t('common.published') : t('common.draft')}</Badge>
                <Icon name="chevron" directional className="size-4 text-slate-400" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Dialog open={creating} onClose={() => setCreating(false)} title={t('admin.newQuiz')} size="lg">
        {creating && (
          <QuizForm
            courses={courses.data ?? []}
            onDone={(saved) => {
              setCreating(false)
              if (saved) navigate(`/admin/quizzes/${saved.id}`)
            }}
          />
        )}
      </Dialog>
    </div>
  )
}
