import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Button, Card, ErrorState, Field, InlineAlert, Input, LoadingState, Select } from '../../components/ui'
import type { Json } from '../../lib/database.types'
import { describeError, unwrap } from '../../lib/errors'
import { useI18n } from '../../lib/i18n'
import { calculateGpa, calculateGrade, newGradeItem, type GradeCourse, type GradeItem } from '../../lib/studyTools'
import { supabase } from '../../lib/supabase'

interface Sheet {
  name: string
  items: GradeItem[]
  target: string
  courses: GradeCourse[]
  scale: string
  previousGpa: string
  previousHours: string
}

const newCourse = (): GradeCourse => ({ name: '', credits: '', points: '' })
const initialSheet: Sheet = {
  name: '', items: [newGradeItem()], target: '', courses: [newCourse()],
  scale: '4', previousGpa: '0', previousHours: '0',
}

function readSheet(value: Json | undefined): Sheet {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return initialSheet
  const text = (input: Json | undefined, fallback = '') => typeof input === 'string' ? input : fallback
  const rows = (input: Json | undefined) => Array.isArray(input) ?
    input.slice(0, 30).filter((row): row is Record<string, Json | undefined> => row != null && typeof row === 'object' && !Array.isArray(row)) : []
  return {
    name: text(value.name),
    target: text(value.target),
    scale: text(value.scale, '4'),
    previousGpa: text(value.previousGpa, '0'),
    previousHours: text(value.previousHours, '0'),
    items: rows(value.items).map((row) => ({
      name: text(row.name), weight: text(row.weight), maximum: text(row.maximum, '100'),
      attempts: text(row.attempts), method: row.method === 'average' ? 'average' : 'highest',
    })),
    courses: rows(value.courses).map((row) => ({ name: text(row.name), credits: text(row.credits), points: text(row.points) })),
  }
}

function GradeForm({ userId, saved }: { userId: string; saved: Json | undefined }) {
  const { t, locale } = useI18n()
  const client = useQueryClient()
  const [sheet, setSheet] = useState(() => readSheet(saved))
  const save = useMutation({
    mutationFn: async () => {
      const data: Json = {
        ...sheet, items: sheet.items.map((item) => ({ ...item })), courses: sheet.courses.map((course) => ({ ...course })),
      }
      const result = await supabase.from('student_grade_sheets').upsert({ user_id: userId, sheet: data })
      if (result.error) throw result.error
      return data
    },
    onSuccess: (data) => client.setQueryData(['me', 'grade-sheet', userId], { sheet: data }),
  })
  const grade = calculateGrade(sheet.items, sheet.target)
  const gpa = calculateGpa(sheet.courses, sheet.scale, sheet.previousGpa, sheet.previousHours)
  const format = (value: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value)
  const patch = (next: Partial<Sheet>) => {
    save.reset()
    setSheet((current) => ({ ...current, ...next }))
  }
  const updateItem = (index: number, next: Partial<GradeItem>) =>
    patch({ items: sheet.items.map((item, i) => i === index ? { ...item, ...next } : item) })
  const updateCourse = (index: number, next: Partial<GradeCourse>) =>
    patch({ courses: sheet.courses.map((course, i) => i === index ? { ...course, ...next } : course) })

  return (
    <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); save.mutate() }}>
      <fieldset className="space-y-4" disabled={save.isPending}>
        <Card className="space-y-4 p-4 sm:p-6">
          <h2 className="text-lg font-semibold">{t('study.courseGrade')}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t('study.courseName')}>
              {(props) => <Input {...props} value={sheet.name} maxLength={80} onChange={(e) => patch({ name: e.target.value })} />}
            </Field>
            <Field label={t('study.target')}>
              {(props) => <Input {...props} inputMode="decimal" maxLength={8} value={sheet.target} onChange={(e) => patch({ target: e.target.value })} />}
            </Field>
          </div>
          {sheet.items.map((item, index) => (
            <fieldset className="space-y-2 border-t border-slate-200 py-3 dark:border-slate-800" key={index}>
              <legend className="pe-2 text-sm font-semibold">{t('study.component', { n: index + 1 })}</legend>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                <Field label={t('study.componentName')}>
                  {(props) => <Input {...props} value={item.name} maxLength={80} onChange={(e) => updateItem(index, { name: e.target.value })} />}
                </Field>
                <Field label={t('study.weight')}>
                  {(props) => <Input {...props} inputMode="decimal" maxLength={8} value={item.weight} onChange={(e) => updateItem(index, { weight: e.target.value })} />}
                </Field>
                <Field label={t('study.maximum')}>
                  {(props) => <Input {...props} inputMode="decimal" maxLength={8} value={item.maximum} onChange={(e) => updateItem(index, { maximum: e.target.value })} />}
                </Field>
                <Field label={t('study.attempts')} hint={t('study.attemptHint')}>
                  {(props) => <Input {...props} value={item.attempts} maxLength={160} onChange={(e) => updateItem(index, { attempts: e.target.value })} />}
                </Field>
                <Field label={t('study.method')}>
                  {(props) => <Select {...props} value={item.method} onChange={(e) => updateItem(index, { method: e.target.value === 'average' ? 'average' : 'highest' })}>
                    <option value="highest">{t('study.highest')}</option>
                    <option value="average">{t('study.average')}</option>
                  </Select>}
                </Field>
              </div>
              <Button variant="ghost" size="sm" onClick={() => patch({ items: sheet.items.filter((_, i) => i !== index) })}>
                {t('study.removeComponent', { n: index + 1 })}
              </Button>
            </fieldset>
          ))}
          <Button variant="secondary" disabled={sheet.items.length >= 30} onClick={() => patch({ items: [...sheet.items, newGradeItem()] })}>
            {t('study.addComponent')}
          </Button>
          {grade.invalid || grade.targetInvalid ? (
            <p className="text-sm text-rose-700 dark:text-rose-300">{t('study.invalidGrade')}</p>
          ) : (
            <div className="space-y-1 text-sm" role="status">
              <p>{t('study.earned', { value: format(grade.earned) })}</p>
              {grade.required !== null && <p>{t(grade.required > 100 ? 'study.unreachable' : 'study.required', { value: format(grade.required) })}</p>}
            </div>
          )}
        </Card>
        <Card className="space-y-4 p-4 sm:p-6">
          <h2 className="text-lg font-semibold">{t('study.gpa')}</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label={t('study.scale')}>
              {(props) => <Input {...props} inputMode="decimal" maxLength={8} value={sheet.scale} onChange={(e) => patch({ scale: e.target.value })} />}
            </Field>
            <Field label={t('study.priorGpa')}>
              {(props) => <Input {...props} inputMode="decimal" maxLength={8} value={sheet.previousGpa} onChange={(e) => patch({ previousGpa: e.target.value })} />}
            </Field>
            <Field label={t('study.priorHours')}>
              {(props) => <Input {...props} inputMode="decimal" maxLength={8} value={sheet.previousHours} onChange={(e) => patch({ previousHours: e.target.value })} />}
            </Field>
          </div>
          {sheet.courses.map((course, index) => (
            <fieldset className="space-y-2 border-t border-slate-200 py-3 dark:border-slate-800" key={index}>
              <legend className="pe-2 text-sm font-semibold">{t('study.courseRow', { n: index + 1 })}</legend>
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label={t('study.courseName')}>
                  {(props) => <Input {...props} value={course.name} maxLength={80} onChange={(e) => updateCourse(index, { name: e.target.value })} />}
                </Field>
                <Field label={t('study.credits')}>
                  {(props) => <Input {...props} inputMode="decimal" maxLength={8} value={course.credits} onChange={(e) => updateCourse(index, { credits: e.target.value })} />}
                </Field>
                <Field label={t('study.points')}>
                  {(props) => <Input {...props} inputMode="decimal" maxLength={8} value={course.points} onChange={(e) => updateCourse(index, { points: e.target.value })} />}
                </Field>
              </div>
              <Button variant="ghost" size="sm" onClick={() => patch({ courses: sheet.courses.filter((_, i) => i !== index) })}>
                {t('study.removeCourse', { n: index + 1 })}
              </Button>
            </fieldset>
          ))}
          <Button variant="secondary" disabled={sheet.courses.length >= 30} onClick={() => patch({ courses: [...sheet.courses, newCourse()] })}>
            {t('study.addCourse')}
          </Button>
          {gpa.invalid ? <p className="text-sm text-rose-700 dark:text-rose-300">{t('study.invalidGpa')}</p> :
            <div className="space-y-1 text-sm" role="status">
              {gpa.semester !== null && <p>{t('study.semester', { value: format(gpa.semester) })}</p>}
              {gpa.cumulative !== null && <p>{t('study.cumulative', { value: format(gpa.cumulative) })}</p>}
            </div>}
        </Card>
        {save.isError && <InlineAlert>{describeError(save.error, t)}</InlineAlert>}
        {save.isSuccess && <InlineAlert tone="success">{t('study.saved')}</InlineAlert>}
        <Button type="submit" loading={save.isPending}>{t('common.save')}</Button>
      </fieldset>
    </form>
  )
}

export default function Grades({ userId }: { userId: string }) {
  const query = useQuery({
    queryKey: ['me', 'grade-sheet', userId],
    queryFn: async () => unwrap(await supabase.from('student_grade_sheets').select('sheet').eq('user_id', userId).maybeSingle()),
  })
  if (query.isPending) return <LoadingState rows={3} />
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />
  return <GradeForm userId={userId} saved={query.data?.sheet} />
}
