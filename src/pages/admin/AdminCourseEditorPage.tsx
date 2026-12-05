import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useAdminResources, useDelete, useMoveAdminItem, useUpsert } from '../../api/admin'
import { useChapters, useCourse, useCourses, useQuizzes } from '../../api/catalog'
import { Badge, Button, Card, Dialog, EmptyState, ErrorState, Icon, InlineAlert, LoadingState } from '../../components/ui'
import { describeError } from '../../lib/errors'
import { formatBytes } from '../../lib/format'
import { useI18n, type TranslationKey } from '../../lib/i18n'
import type { Chapter, Course, Quiz, Resource } from '../../lib/types'
import NotFoundPage from '../NotFoundPage'
import { OrderButtons, PublicationActions, PublicationCheckbox, usePublicationSelection } from './EditorRowControls'
import { ChapterForm, CourseForm, QuizForm, ResourceForm } from './forms'

type Editing =
  | { type: 'course' }
  | { type: 'chapter'; chapter?: Chapter }
  | { type: 'resource'; resource?: Resource }
  | { type: 'quiz' }
  | null

function PublishBadge({ table, row, label }: { table: 'chapters' | 'resources' | 'quizzes'; row: { id: string; is_published: boolean }; label: string }) {
  const { t } = useI18n()
  const upsert = useUpsert(table)
  return (
    <button
      type="button"
      disabled={upsert.isPending}
      onClick={() => upsert.mutate({ id: row.id, is_published: !row.is_published })}
      aria-label={`${t(row.is_published ? 'common.published' : 'common.draft')} · ${row.is_published ? t('admin.unpublish') : t('admin.publish')}: ${label}`}
    >
      <Badge tone={row.is_published ? 'green' : 'slate'}>{row.is_published ? t('common.published') : t('common.draft')}</Badge>
    </button>
  )
}

function RowActions({ onEdit, onDelete, label }: { onEdit?: () => void; onDelete: () => void; label: string }) {
  const { t } = useI18n()
  return (
    <div className="flex shrink-0 gap-1">
      {onEdit && (
        <Button variant="ghost" size="sm" onClick={onEdit} aria-label={`${t('common.edit')}: ${label}`}>
          <Icon name="edit" className="size-4" />
        </Button>
      )}
      <Button
        variant="ghost"
        size="sm"
        aria-label={`${t('common.delete')}: ${label}`}
        onClick={() => {
          if (window.confirm(t('common.confirmDelete', { name: label }))) onDelete()
        }}
      >
        <Icon name="trash" className="size-4 text-rose-600" />
      </Button>
    </div>
  )
}

export default function AdminCourseEditorPage() {
  const { courseId } = useParams()
  const { t, pick } = useI18n()
  const navigate = useNavigate()
  const course = useCourse(courseId)
  const courses = useCourses()
  const chapters = useChapters(courseId)
  const resources = useAdminResources(courseId)
  const quizzes = useQuizzes(courseId)
  const moveChapter = useMoveAdminItem('chapters')
  const moveResource = useMoveAdminItem('resources')
  const chapterSelection = usePublicationSelection('chapters', chapters.data ?? [])
  const resourceSelection = usePublicationSelection('resources', resources.data ?? [])
  const quizSelection = usePublicationSelection('quizzes', quizzes.data ?? [])
  const delChapter = useDelete('chapters')
  const delResource = useDelete('resources')
  const delQuiz = useDelete('quizzes')
  const [editing, setEditing] = useState<Editing>(null)

  if (course.isPending) return <LoadingState rows={4} />
  if (course.isError) return <ErrorState error={course.error} onRetry={() => void course.refetch()} />
  if (!course.data) return <NotFoundPage />
  const c: Course = course.data
  const chapterList = chapters.data ?? []
  const close = () => setEditing(null)

  return (
    <div className="space-y-6">
      <Link to="/admin/courses" className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-indigo-700 dark:text-slate-400">
        <Icon name="chevron" directional className="size-4 rotate-180" />
        {t('admin.courses')}
      </Link>
      <Card className="flex flex-wrap items-center gap-3 p-5">
        <span className="font-mono text-sm font-semibold text-indigo-700 dark:text-indigo-300" dir="ltr">{c.code}</span>
        <h2 className="text-xl font-bold">{pick(c, 'title')}</h2>
        <Badge tone={c.is_published ? 'green' : 'slate'}>{c.is_published ? t('common.published') : t('common.draft')}</Badge>
        <div className="ms-auto flex gap-2">
          <Link to={`/courses/${c.id}`} className="inline-flex h-9 items-center gap-1 rounded-xl px-3 text-sm font-medium text-indigo-700 hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-slate-800">
            <Icon name="eye" className="size-4" />
            {t('common.view')}
          </Link>
          <Button variant="secondary" size="sm" onClick={() => setEditing({ type: 'course' })}>
            <Icon name="edit" className="size-4" />
            {t('admin.editCourse')}
          </Button>
        </div>
      </Card>

      {/* Chapters */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-lg font-semibold">{t('admin.chapters')}</h3>
          <Button size="sm" variant="secondary" onClick={() => setEditing({ type: 'chapter' })}>
            <Icon name="plus" className="size-4" />
            {t('admin.newChapter')}
          </Button>
        </div>
        <PublicationActions selection={chapterSelection} />
        {moveChapter.isError && <InlineAlert>{describeError(moveChapter.error, t)}</InlineAlert>}
        {chapters.isPending ? (
          <LoadingState rows={2} />
        ) : chapters.isError ? (
          <ErrorState error={chapters.error} onRetry={() => void chapters.refetch()} />
        ) : chapterList.length === 0 ? (
          <EmptyState title={t('courses.noChapters')} />
        ) : (
          <ul className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
            {chapterList.map((ch, index) => (
              <li key={ch.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <PublicationCheckbox selection={chapterSelection} id={ch.id} label={pick(ch, 'title')} />
                <span className="flex-1 font-medium">{pick(ch, 'title')}</span>
                <OrderButtons move={moveChapter} id={ch.id} label={pick(ch, 'title')} start={index === 0} end={index === chapterList.length - 1} />
                <PublishBadge table="chapters" row={ch} label={pick(ch, 'title')} />
                <RowActions label={pick(ch, 'title')} onEdit={() => setEditing({ type: 'chapter', chapter: ch })} onDelete={() => delChapter.mutate(ch.id)} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Resources */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-lg font-semibold">{t('admin.resources')}</h3>
          <Button size="sm" variant="secondary" onClick={() => setEditing({ type: 'resource' })}>
            <Icon name="upload" className="size-4" />
            {t('admin.newResource')}
          </Button>
        </div>
        <PublicationActions selection={resourceSelection} />
        {moveResource.isError && <InlineAlert>{describeError(moveResource.error, t)}</InlineAlert>}
        {resources.isPending ? (
          <LoadingState rows={2} />
        ) : resources.isError ? (
          <ErrorState error={resources.error} onRetry={() => void resources.refetch()} />
        ) : resources.data.length === 0 ? (
          <EmptyState title={t('courses.noResources')} />
        ) : (
          <ul className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
            {resources.data.map((r, index, rows) => {
              const ch = chapterList.find((x) => x.id === r.chapter_id)
              return (
                <li key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <PublicationCheckbox selection={resourceSelection} id={r.id} label={pick(r, 'title')} />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{pick(r, 'title')}</p>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {t(`resource.kind.${r.kind}` as TranslationKey)}
                      {ch ? ` · ${pick(ch, 'title')}` : ''}
                      {r.file_name ? ` · ${r.file_name}` : ''}
                      {r.file_size ? ` · ${formatBytes(r.file_size)}` : ''}
                    </p>
                  </div>
                  <OrderButtons move={moveResource} id={r.id} label={pick(r, 'title')} start={index === 0} end={index === rows.length - 1} />
                  <PublishBadge table="resources" row={r} label={pick(r, 'title')} />
                  <RowActions label={pick(r, 'title')} onEdit={() => setEditing({ type: 'resource', resource: r })} onDelete={() => delResource.mutate(r.id)} />
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {/* Quizzes */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-lg font-semibold">{t('admin.quizzes')}</h3>
          <Button size="sm" variant="secondary" onClick={() => setEditing({ type: 'quiz' })}>
            <Icon name="plus" className="size-4" />
            {t('admin.newQuiz')}
          </Button>
        </div>
        <PublicationActions selection={quizSelection} />
        {quizzes.isPending ? (
          <LoadingState rows={2} />
        ) : quizzes.isError ? (
          <ErrorState error={quizzes.error} onRetry={() => void quizzes.refetch()} />
        ) : quizzes.data.length === 0 ? (
          <EmptyState icon="quiz" title={t('admin.noQuizzes')} />
        ) : (
          <ul className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
            {quizzes.data.map((q: Quiz) => (
              <li key={q.id} className="flex items-center gap-3 px-4 py-3">
                <PublicationCheckbox selection={quizSelection} id={q.id} label={pick(q, 'title')} />
                <Link to={`/admin/quizzes/${q.id}`} className="flex-1 font-medium hover:underline">
                  {pick(q, 'title')}
                </Link>
                <PublishBadge table="quizzes" row={q} label={pick(q, 'title')} />
                <RowActions label={pick(q, 'title')} onEdit={() => navigate(`/admin/quizzes/${q.id}`)} onDelete={() => delQuiz.mutate(q.id)} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <Dialog
        open={editing !== null}
        onClose={close}
        size="lg"
        title={
          editing?.type === 'course'
            ? t('admin.editCourse')
            : editing?.type === 'chapter'
              ? t('admin.newChapter')
              : editing?.type === 'resource'
                ? t('admin.newResource')
                : t('admin.newQuiz')
        }
      >
        {editing?.type === 'course' && <CourseForm course={c} onDone={close} />}
        {editing?.type === 'chapter' && (
          <ChapterForm courseId={c.id} chapter={editing.chapter} nextOrder={chapterList.length + 1} onDone={close} />
        )}
        {editing?.type === 'resource' && <ResourceForm courseId={c.id} chapters={chapterList} resource={editing.resource} onDone={close} />}
        {editing?.type === 'quiz' && (
          <QuizForm
            courses={courses.data ?? [c]}
            chapters={chapterList}
            defaultCourseId={c.id}
            onDone={(saved) => {
              close()
              if (saved) navigate(`/admin/quizzes/${saved.id}`)
            }}
          />
        )}
      </Dialog>
    </div>
  )
}
