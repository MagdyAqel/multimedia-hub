import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useDeleteQuestion, useDuplicateQuiz, useMoveAdminItem, useQuestionsWithKey, useQuizQuestionStats } from '../../api/admin'
import { useChapters, useCourses, useQuiz } from '../../api/catalog'
import { QuestionReview } from '../../components/QuestionReview'
import { Badge, Button, Card, Dialog, EmptyState, ErrorState, Field, Icon, InlineAlert, Input, LoadingState, Select } from '../../components/ui'
import { describeError } from '../../lib/errors'
import { formatDuration } from '../../lib/format'
import { useI18n } from '../../lib/i18n'
import type { QuestionWithKey } from '../../lib/types'
import NotFoundPage from '../NotFoundPage'
import { OrderButtons } from './EditorRowControls'
import { QuizForm } from './forms'
import { ImportQuestions } from './ImportQuestions'
import { QuestionForm } from './QuestionForm'
import { QuizAttempts } from './QuizAttempts'

type Editing = { type: 'quiz' } | { type: 'question'; question?: QuestionWithKey } | { type: 'import' } | null

export default function AdminQuizEditorPage() {
  const { quizId } = useParams()
  const navigate = useNavigate()
  const { t, pick } = useI18n()
  const quiz = useQuiz(quizId)
  const courses = useCourses()
  const chapters = useChapters(quiz.data?.course_id)
  const questions = useQuestionsWithKey(quizId)
  const stats = useQuizQuestionStats(quizId)
  const statsByQuestion = new Map(stats.data?.map((row) => [row.question_id, row]))
  const del = useDeleteQuestion(quizId ?? '')
  const move = useMoveAdminItem('questions')
  const duplicate = useDuplicateQuiz()
  const [search, setSearch] = useState('')
  const [questionType, setQuestionType] = useState('')
  const normalizedSearch = search.trim().toLowerCase()
  const filtered = (questions.data ?? []).filter((question) =>
    (!questionType || question.type === questionType) && question.prompt.toLowerCase().includes(normalizedSearch),
  )
  const isFiltered = Boolean(normalizedSearch || questionType)
  const [editing, setEditing] = useState<Editing>(null)

  if (quiz.isPending) return <LoadingState rows={4} />
  if (quiz.isError) return <ErrorState error={quiz.error} onRetry={() => void quiz.refetch()} />
  if (!quiz.data) return <NotFoundPage />
  const q = quiz.data
  const close = () => setEditing(null)

  return (
    <div className="space-y-6">
      <Link to={`/admin/courses/${q.course_id}`} className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-indigo-700 dark:text-slate-400">
        <Icon name="chevron" directional className="size-4 rotate-180" />
        {t('admin.course')}
      </Link>
      <Card className="flex flex-wrap items-center gap-3 p-5">
        <h2 className="text-xl font-bold">{pick(q, 'title')}</h2>
        <Badge tone={q.is_published ? 'green' : 'slate'}>{q.is_published ? t('common.published') : t('common.draft')}</Badge>
        <Badge tone="purple">
          <span dir="ltr">{q.time_limit_seconds ? formatDuration(q.time_limit_seconds) : '∞'}</span>
        </Badge>
        {q.questions_per_attempt && <Badge tone="amber">{t('quiz.randomized', { n: q.questions_per_attempt })}</Badge>}
        <div className="ms-auto flex flex-wrap gap-2">
          <Link to={`/quizzes/${q.id}`} className="inline-flex h-9 items-center gap-1 rounded-xl px-3 text-sm font-medium text-indigo-700 hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-slate-800">
            <Icon name="eye" className="size-4" />
            {t('common.view')}
          </Link>
          <Button variant="secondary" size="sm" loading={duplicate.isPending}
            onClick={() => duplicate.mutate(q.id, { onSuccess: (id) => navigate(`/admin/quizzes/${id}`) })}>
            {t('admin.duplicateQuiz')}
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setEditing({ type: 'quiz' })}>
            <Icon name="edit" className="size-4" />
            {t('admin.editQuiz')}
          </Button>
        </div>
      </Card>

      {duplicate.isError && <InlineAlert>{describeError(duplicate.error, t)}</InlineAlert>}
      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-semibold">
            {t('admin.questionBank')}{' '}
            {questions.data && <span className="text-sm font-normal text-slate-600 dark:text-slate-400">({t('admin.questionsCount', { n: questions.data.length })})</span>}
          </h3>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" onClick={() => setEditing({ type: 'import' })}>
              <Icon name="upload" className="size-4" />
              {t('admin.import')}
            </Button>
            <Button size="sm" onClick={() => setEditing({ type: 'question' })}>
              <Icon name="plus" className="size-4" />
              {t('admin.newQuestion')}
            </Button>
          </div>
        </div>
        <div className="mb-4 grid gap-3 sm:grid-cols-2">
          <Field label={t('admin.searchQuestions')}>
            {(props) => <Input {...props} type="search" value={search} onChange={(event) => setSearch(event.target.value)} />}
          </Field>
          <Field label={t('admin.questionTypeFilter')}>
            {(props) => <Select {...props} value={questionType} onChange={(event) => setQuestionType(event.target.value)}>
              <option value="">{t('common.all')}</option>
              <option value="mcq">{t('admin.type.mcq')}</option>
              <option value="true_false">{t('admin.type.true_false')}</option>
            </Select>}
          </Field>
        </div>
        {move.isError && <InlineAlert>{describeError(move.error, t)}</InlineAlert>}
        {stats.isPending && <LoadingState rows={1} />}
        {stats.isError && <ErrorState error={stats.error} onRetry={() => void stats.refetch()} />}
        {questions.isPending ? (
          <LoadingState rows={3} />
        ) : questions.isError ? (
          <ErrorState error={questions.error} onRetry={() => void questions.refetch()} />
        ) : filtered.length === 0 ? (
          <EmptyState icon="quiz" title={t(isFiltered ? 'admin.noMatchingQuestions' : 'admin.noQuestions')} />
        ) : (
          <div className="space-y-4">
            {filtered.map((qq, i) => {
              const analytics = statsByQuestion.get(qq.id)
              return (
                <QuestionReview
                  key={qq.id}
                  index={i + 1}
                  prompt={qq.prompt}
                  options={qq.question_options}
                  explanation={qq.explanation}
                  header={
                    <>
                      <Badge tone="purple">{qq.type === 'mcq' ? t('admin.type.mcq') : t('admin.type.true_false')}</Badge>
                      <Badge>{t('common.points', { n: qq.points })}</Badge>
                      {analytics && (
                        <Badge>{t('admin.questionPerformance', {
                          n: analytics.attempt_count,
                          percent: analytics.percent_correct,
                        })}</Badge>
                    )}
                  </>
                }
                  actions={
                    <div className="flex flex-wrap gap-1">
                      {!isFiltered && <OrderButtons move={move} id={qq.id} label={qq.prompt}
                        start={i === 0} end={i === filtered.length - 1} />}
                      <Button variant="ghost" size="sm" onClick={() => setEditing({ type: 'question', question: qq })} aria-label={`${t('common.edit')} #${i + 1}`}>
                        <Icon name="edit" className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`${t('common.delete')} #${i + 1}`}
                        onClick={() => {
                          if (window.confirm(t('common.confirmDelete', { name: qq.prompt.slice(0, 60) }))) del.mutate(qq.id)
                        }}
                      >
                        <Icon name="trash" className="size-4 text-rose-600" />
                      </Button>
                    </div>
                  }
                />
              )
            })}
          </div>
        )}
      </section>

      <QuizAttempts quizId={q.id} />

      <Dialog
        open={editing !== null}
        onClose={close}
        size="lg"
        title={
          editing?.type === 'quiz'
            ? t('admin.editQuiz')
            : editing?.type === 'import'
              ? t('admin.import')
              : editing?.type === 'question' && editing.question
                ? t('admin.editQuestion')
                : t('admin.newQuestion')
        }
      >
        {editing?.type === 'quiz' && <QuizForm quiz={q} courses={courses.data ?? []} chapters={chapters.data ?? []} onDone={close} />}
        {editing?.type === 'question' && <QuestionForm quizId={q.id} question={editing.question} onDone={close} />}
        {editing?.type === 'import' && <ImportQuestions quizId={q.id} onDone={close} />}
      </Dialog>
    </div>
  )
}
