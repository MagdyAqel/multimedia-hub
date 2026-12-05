import { useState, type FormEvent } from 'react'
import { removeCourseFile, uploadCourseFile, useUpsert } from '../../api/admin'
import { useYears } from '../../api/catalog'
import { Button, Checkbox, Field, InlineAlert, Input, Select, Textarea } from '../../components/ui'
import { describeError } from '../../lib/errors'
import { ACCEPTED_UPLOAD_TYPES, MAX_UPLOAD_BYTES } from '../../lib/files'
import { useI18n, type TranslationKey } from '../../lib/i18n'
import type { Chapter, Course, Quiz, Resource, ResourceKind } from '../../lib/types'

const COLORS = ['indigo', 'purple', 'violet', 'blue', 'fuchsia', 'sky']
const KINDS: ResourceKind[] = ['lecture', 'summary', 'previous_exam', 'other']

function FormActions({ busy, onCancel }: { busy: boolean; onCancel: () => void }) {
  const { t } = useI18n()
  return (
    <div className="flex justify-end gap-2 pt-2">
      <Button variant="secondary" onClick={onCancel}>
        {t('common.cancel')}
      </Button>
      <Button type="submit" loading={busy}>
        {t('common.save')}
      </Button>
    </div>
  )
}

// ---------------------------------------------------------------------------
export function CourseForm({ course, onDone }: { course?: Course; onDone: () => void }) {
  const { t, pick } = useI18n()
  const years = useYears()
  const upsert = useUpsert<Partial<Course>>('courses')
  const [form, setForm] = useState({
    code: course?.code ?? '',
    title_en: course?.title_en ?? '',
    title_ar: course?.title_ar ?? '',
    description_en: course?.description_en ?? '',
    description_ar: course?.description_ar ?? '',
    year_id: course?.year_id ?? 1,
    semester: course?.semester ?? 1,
    color: course?.color ?? 'indigo',
    is_published: course?.is_published ?? false,
  })
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }))

  function submit(e: FormEvent) {
    e.preventDefault()
    upsert.mutate({ ...form, code: form.code.trim().toUpperCase(), id: course?.id }, { onSuccess: onDone })
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={t('admin.code')}>
          {(p) => <Input {...p} required minLength={2} maxLength={20} dir="ltr" value={form.code} onChange={(e) => set('code', e.target.value)} />}
        </Field>
        <Field label={t('courses.year')}>
          {(p) => (
            <Select {...p} value={form.year_id} onChange={(e) => set('year_id', Number(e.target.value))}>
              {years.data?.map((y) => (
                <option key={y.id} value={y.id}>
                  {pick(y, 'name')}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label={t('courses.semester')}>
          {(p) => (
            <Select {...p} value={form.semester} onChange={(e) => set('semester', Number(e.target.value))}>
              <option value={1}>{t('courses.semesterN', { n: 1 })}</option>
              <option value={2}>{t('courses.semesterN', { n: 2 })}</option>
              <option value={3}>{t('courses.summerSemester')}</option>
            </Select>
          )}
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('admin.titleAr')}>
          {(p) => <Input {...p} required minLength={2} dir="rtl" value={form.title_ar} onChange={(e) => set('title_ar', e.target.value)} />}
        </Field>
        <Field label={t('admin.titleEn')}>
          {(p) => <Input {...p} required minLength={2} dir="ltr" value={form.title_en} onChange={(e) => set('title_en', e.target.value)} />}
        </Field>
        <Field label={t('admin.descriptionAr')}>
          {(p) => <Textarea {...p} dir="rtl" value={form.description_ar} onChange={(e) => set('description_ar', e.target.value)} />}
        </Field>
        <Field label={t('admin.descriptionEn')}>
          {(p) => <Textarea {...p} dir="ltr" value={form.description_en} onChange={(e) => set('description_en', e.target.value)} />}
        </Field>
      </div>
      <div className="flex flex-wrap items-end gap-4">
        <Field label={t('admin.color')}>
          {(p) => (
            <Select {...p} value={form.color} onChange={(e) => set('color', e.target.value)}>
              {COLORS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Checkbox label={t('admin.published')} checked={form.is_published} onChange={(e) => set('is_published', e.target.checked)} />
      </div>
      {upsert.isError && <InlineAlert>{describeError(upsert.error, t)}</InlineAlert>}
      <FormActions busy={upsert.isPending} onCancel={onDone} />
    </form>
  )
}

// ---------------------------------------------------------------------------
export function ChapterForm({ courseId, chapter, nextOrder, onDone }: { courseId: string; chapter?: Chapter; nextOrder: number; onDone: () => void }) {
  const { t } = useI18n()
  const upsert = useUpsert<Partial<Chapter>>('chapters')
  const [form, setForm] = useState({
    title_ar: chapter?.title_ar ?? '',
    title_en: chapter?.title_en ?? '',
    sort_order: chapter?.sort_order ?? nextOrder,
    is_published: chapter?.is_published ?? true,
  })
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        upsert.mutate({ ...form, course_id: courseId, id: chapter?.id }, { onSuccess: onDone })
      }}
      className="space-y-4"
    >
      <Field label={t('admin.titleAr')}>
        {(p) => <Input {...p} required dir="rtl" value={form.title_ar} onChange={(e) => setForm({ ...form, title_ar: e.target.value })} />}
      </Field>
      <Field label={t('admin.titleEn')}>
        {(p) => <Input {...p} required dir="ltr" value={form.title_en} onChange={(e) => setForm({ ...form, title_en: e.target.value })} />}
      </Field>
      <div className="flex flex-wrap items-end gap-4">
        <Field label={t('admin.order')}>
          {(p) => <Input {...p} type="number" className="w-28" value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: Number(e.target.value) })} />}
        </Field>
        <Checkbox label={t('admin.published')} checked={form.is_published} onChange={(e) => setForm({ ...form, is_published: e.target.checked })} />
      </div>
      {upsert.isError && <InlineAlert>{describeError(upsert.error, t)}</InlineAlert>}
      <FormActions busy={upsert.isPending} onCancel={onDone} />
    </form>
  )
}

// ---------------------------------------------------------------------------
export function ResourceForm({
  courseId,
  chapters,
  resource,
  onDone,
}: {
  courseId: string
  chapters: Chapter[]
  resource?: Resource
  onDone: () => void
}) {
  const { t, pick } = useI18n()
  const upsert = useUpsert<Partial<Resource>>('resources')
  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState({
    title_ar: resource?.title_ar ?? '',
    title_en: resource?.title_en ?? '',
    description: resource?.description ?? '',
    kind: resource?.kind ?? ('lecture' as ResourceKind),
    chapter_id: resource?.chapter_id ?? '',
    external_url: resource?.external_url ?? '',
    exam_year: resource?.exam_year ? String(resource.exam_year) : '',
    sort_order: resource?.sort_order ?? 0,
    is_published: resource?.is_published ?? false,
  })

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!file && !resource?.file_path && !form.external_url.trim()) {
      setError(t('admin.sourceRequired'))
      return
    }
    if (file && file.size > MAX_UPLOAD_BYTES) {
      setError(t('admin.fileTooLarge'))
      return
    }
    try {
      let fileMeta: Partial<Resource> = {}
      if (file) {
        setUploading(true)
        fileMeta = { ...(await uploadCourseFile(courseId, file)), external_url: null }
      } else if (form.external_url.trim() && !resource?.file_path) {
        fileMeta = { external_url: form.external_url.trim(), file_name: form.external_url.split('/').pop() ?? null }
      }
      await upsert.mutateAsync({
        id: resource?.id,
        course_id: courseId,
        title_ar: form.title_ar,
        title_en: form.title_en,
        description: form.description,
        kind: form.kind,
        chapter_id: form.chapter_id || null,
        exam_year: form.exam_year ? Number(form.exam_year) : null,
        sort_order: form.sort_order,
        is_published: form.is_published,
        ...fileMeta,
      })
      // Replacing a stored file: delete the previous object.
      if (file && resource?.file_path) await removeCourseFile(resource.file_path)
      onDone()
    } catch (err) {
      setError(describeError(err, t))
    } finally {
      setUploading(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('admin.titleAr')}>
          {(p) => <Input {...p} required dir="rtl" value={form.title_ar} onChange={(e) => setForm({ ...form, title_ar: e.target.value })} />}
        </Field>
        <Field label={t('admin.titleEn')}>
          {(p) => <Input {...p} required dir="ltr" value={form.title_en} onChange={(e) => setForm({ ...form, title_en: e.target.value })} />}
        </Field>
        <Field label={t('admin.kind')}>
          {(p) => (
            <Select {...p} value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as ResourceKind })}>
              {KINDS.map((k) => (
                <option key={k} value={k}>
                  {t(`resource.kind.${k}` as TranslationKey)}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label={t('admin.chapter')}>
          {(p) => (
            <Select {...p} value={form.chapter_id} onChange={(e) => setForm({ ...form, chapter_id: e.target.value })}>
              <option value="">{t('admin.noChapter')}</option>
              {chapters.map((c) => (
                <option key={c.id} value={c.id}>
                  {pick(c, 'title')}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>
      <Field label={t('admin.description')}>
        {(p) => <Textarea {...p} dir="auto" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />}
      </Field>
      <Field label={t('admin.file')} hint={resource?.file_name ?? undefined}>
        {(p) => <Input {...p} type="file" accept={ACCEPTED_UPLOAD_TYPES} onChange={(e) => setFile(e.target.files?.[0] ?? null)} />}
      </Field>
      {!resource?.file_path && (
        <Field label={t('admin.externalUrl')}>
          {(p) => (
            <Input {...p} type="text" inputMode="url" pattern="(https://|/).*" dir="ltr" value={form.external_url} onChange={(e) => setForm({ ...form, external_url: e.target.value })} />
          )}
        </Field>
      )}
      <div className="flex flex-wrap items-end gap-4">
        {form.kind === 'previous_exam' && (
          <Field label={t('admin.examYear')}>
            {(p) => <Input {...p} type="number" min={1990} max={2100} className="w-28" value={form.exam_year} onChange={(e) => setForm({ ...form, exam_year: e.target.value })} />}
          </Field>
        )}
        <Field label={t('admin.order')}>
          {(p) => <Input {...p} type="number" className="w-28" value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: Number(e.target.value) })} />}
        </Field>
        <Checkbox label={t('admin.published')} checked={form.is_published} onChange={(e) => setForm({ ...form, is_published: e.target.checked })} />
      </div>
      {uploading && <InlineAlert tone="info">{t('admin.uploading')}</InlineAlert>}
      {error && <InlineAlert>{error}</InlineAlert>}
      <FormActions busy={uploading || upsert.isPending} onCancel={onDone} />
    </form>
  )
}

// ---------------------------------------------------------------------------
export function QuizForm({
  courses,
  chapters,
  quiz,
  defaultCourseId,
  onDone,
}: {
  courses: Course[]
  chapters?: Chapter[]
  quiz?: Quiz
  defaultCourseId?: string
  onDone: (saved?: Quiz) => void
}) {
  const { t, pick } = useI18n()
  const upsert = useUpsert<Partial<Quiz>>('quizzes')
  const [form, setForm] = useState({
    course_id: quiz?.course_id ?? defaultCourseId ?? courses[0]?.id ?? '',
    chapter_id: quiz?.chapter_id ?? '',
    title_ar: quiz?.title_ar ?? '',
    title_en: quiz?.title_en ?? '',
    description: quiz?.description ?? '',
    minutes: quiz?.time_limit_seconds ? String(Math.round(quiz.time_limit_seconds / 60)) : '',
    per_attempt: quiz?.questions_per_attempt ? String(quiz.questions_per_attempt) : '',
    shuffle_questions: quiz?.shuffle_questions ?? true,
    shuffle_options: quiz?.shuffle_options ?? true,
    allow_practice: quiz?.allow_practice ?? true,
    is_published: quiz?.is_published ?? false,
  })
  const courseChapters = (chapters ?? []).filter((c) => c.course_id === form.course_id)

  function submit(e: FormEvent) {
    e.preventDefault()
    upsert.mutate(
      {
        id: quiz?.id,
        course_id: form.course_id,
        chapter_id: form.chapter_id || null,
        title_ar: form.title_ar,
        title_en: form.title_en,
        description: form.description,
        time_limit_seconds: form.minutes ? Math.round(Number(form.minutes) * 60) : null,
        questions_per_attempt: form.per_attempt ? Number(form.per_attempt) : null,
        shuffle_questions: form.shuffle_questions,
        shuffle_options: form.shuffle_options,
        allow_practice: form.allow_practice,
        is_published: form.is_published,
      },
      { onSuccess: (saved) => onDone(saved as Quiz) },
    )
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('admin.course')}>
          {(p) => (
            <Select {...p} required value={form.course_id} onChange={(e) => setForm({ ...form, course_id: e.target.value, chapter_id: '' })}>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {pick(c, 'title')}
                </option>
              ))}
            </Select>
          )}
        </Field>
        {chapters && (
          <Field label={t('admin.chapter')}>
            {(p) => (
              <Select {...p} value={form.chapter_id} onChange={(e) => setForm({ ...form, chapter_id: e.target.value })}>
                <option value="">{t('admin.noChapter')}</option>
                {courseChapters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {pick(c, 'title')}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        )}
        <Field label={t('admin.titleAr')}>
          {(p) => <Input {...p} required dir="rtl" value={form.title_ar} onChange={(e) => setForm({ ...form, title_ar: e.target.value })} />}
        </Field>
        <Field label={t('admin.titleEn')}>
          {(p) => <Input {...p} required dir="ltr" value={form.title_en} onChange={(e) => setForm({ ...form, title_en: e.target.value })} />}
        </Field>
      </div>
      <Field label={t('admin.description')}>
        {(p) => <Textarea {...p} dir="auto" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('admin.timeLimitMinutes')}>
          {(p) => <Input {...p} type="number" min={1} max={240} step="0.5" value={form.minutes} onChange={(e) => setForm({ ...form, minutes: e.target.value })} />}
        </Field>
        <Field label={t('admin.questionsPerAttempt')}>
          {(p) => <Input {...p} type="number" min={1} value={form.per_attempt} onChange={(e) => setForm({ ...form, per_attempt: e.target.value })} />}
        </Field>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <Checkbox label={t('admin.shuffleQuestions')} checked={form.shuffle_questions} onChange={(e) => setForm({ ...form, shuffle_questions: e.target.checked })} />
        <Checkbox label={t('admin.shuffleOptions')} checked={form.shuffle_options} onChange={(e) => setForm({ ...form, shuffle_options: e.target.checked })} />
        <Checkbox label={t('admin.allowPractice')} checked={form.allow_practice} onChange={(e) => setForm({ ...form, allow_practice: e.target.checked })} />
        <Checkbox label={t('admin.published')} checked={form.is_published} onChange={(e) => setForm({ ...form, is_published: e.target.checked })} />
      </div>
      {upsert.isError && <InlineAlert>{describeError(upsert.error, t)}</InlineAlert>}
      <FormActions busy={upsert.isPending} onCancel={() => onDone()} />
    </form>
  )
}
