import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useCourses } from '../../api/catalog'
import { Button, Card, Checkbox, Dialog, ErrorState, Field, InlineAlert, Input, LoadingState, Select } from '../../components/ui'
import type { Database } from '../../lib/database.types'
import { describeError, unwrap } from '../../lib/errors'
import { useI18n } from '../../lib/i18n'
import { supabase } from '../../lib/supabase'

type Entry = Database['public']['Tables']['student_agenda']['Row']
type Scope = 'day' | 'week' | 'month'
const kinds = ['task', 'exam', 'personal'] as const

function nextBoundary(date: Date, scope: Scope, delta: number): Date {
  return scope === 'month' ? new Date(date.getFullYear(), date.getMonth() + delta, 1) :
    new Date(date.getFullYear(), date.getMonth(), date.getDate() + delta * (scope === 'week' ? 7 : 1))
}

function localInput(date: Date): string {
  const adjusted = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
  return adjusted.toISOString().slice(0, 16)
}

export function useAgendaTasks(userId: string) {
  return useQuery({
    queryKey: ['me', 'agenda', userId, 'tasks'],
    queryFn: async () => unwrap(await supabase.from('student_agenda')
      .select('id, title').eq('user_id', userId).eq('kind', 'task').eq('completed', false)
      .order('due_at').order('priority', { ascending: false }).limit(100)),
  })
}

export default function Agenda({ userId }: { userId: string }) {
  const { t, locale, pick } = useI18n()
  const client = useQueryClient()
  const [scope, setScope] = useState<Scope>('week')
  const [anchor, setAnchor] = useState(() => new Date())
  const [editor, setEditor] = useState<Entry | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [status, setStatus] = useState<'all' | 'open' | 'done' | 'late'>('all')
  const start = scope === 'month' ? new Date(anchor.getFullYear(), anchor.getMonth(), 1) :
    new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() - (scope === 'week' ? anchor.getDay() : 0))
  const end = nextBoundary(start, scope, 1)
  const dateTime = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', hour12: true })
  const dateOnly = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' })
  const courses = useCourses()
  const agenda = useQuery({
    queryKey: ['me', 'agenda', userId, start.toISOString(), end.toISOString()],
    queryFn: async () => unwrap(await supabase.from('student_agenda').select('*').eq('user_id', userId)
      .gte('due_at', start.toISOString()).lt('due_at', end.toISOString())
      .order('due_at').order('priority', { ascending: false }).order('id')),
  })
  const save = useMutation({
    mutationFn: async ({ entry, remove }: { entry: Entry; remove?: boolean }) => {
      const { user_id: owner, id, ...fields } = entry
      if (owner !== userId) throw new Error('FORBIDDEN')
      if (remove) {
        const { error } = await supabase.from('student_agenda').delete().eq('user_id', userId).eq('id', id)
        if (error) throw error
        return
      }
      const { error } = await supabase.from('student_agenda').upsert({
        ...fields, id, user_id: userId, title: fields.title.trim(), due_at: new Date(fields.due_at).toISOString(),
      })
      if (error) throw error
    },
    onSuccess: () => {
      setEditor(null)
      setDeleting(false)
      return client.invalidateQueries({ queryKey: ['me', 'agenda', userId] })
    },
  })
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const tick = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(tick)
  }, [])
  const rows = (agenda.data ?? []).filter((row) => {
    if (status === 'done') return row.completed
    if (status === 'open') return !row.completed
    if (status === 'late') return !row.completed && Date.parse(row.due_at) < now
    return true
  })
  function open(entry?: Entry) {
    save.reset()
    setDeleting(false)
    const defaultDate = new Date(anchor)
    defaultDate.setHours(12, 0, 0, 0)
    setEditor(entry ? { ...entry, due_at: localInput(new Date(entry.due_at)) } : {
      user_id: userId, id: crypto.randomUUID(), title: '', kind: 'task', completed: false,
      course_id: null, priority: 2, due_at: localInput(defaultDate),
    })
  }

  return (
    <Card className="space-y-4 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">{t('agenda.title')}</h2>
        <Button onClick={() => open()}>{t('agenda.add')}</Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t('agenda.period')}>
          {(props) => <Select {...props} value={scope} onChange={(e) => setScope(e.target.value === 'day' ? 'day' : e.target.value === 'month' ? 'month' : 'week')}>
            <option value="day">{t('agenda.day')}</option>
            <option value="week">{t('agenda.week')}</option>
            <option value="month">{t('agenda.month')}</option>
          </Select>}
        </Field>
        <Field label={t('agenda.status')}>
          {(props) => <Select {...props} value={status} onChange={(e) => {
            const value = e.target.value
            setStatus(value === 'open' || value === 'done' || value === 'late' ? value : 'all')
          }}>
            <option value="all">{t('common.all')}</option>
            <option value="open">{t('agenda.open')}</option>
            <option value="done">{t('agenda.done')}</option>
            <option value="late">{t('agenda.late')}</option>
          </Select>}
        </Field>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" size="sm" onClick={() => setAnchor(nextBoundary(start, scope, -1))}>{t('agenda.previous')}</Button>
        <Button variant="secondary" size="sm" onClick={() => setAnchor(nextBoundary(start, scope, 1))}>{t('agenda.next')}</Button>
        <p className="text-sm" role="status">{dateOnly.formatRange(start, new Date(+end - 1))}</p>
      </div>
      {agenda.isPending ? <LoadingState rows={3} /> : agenda.isError ?
        <ErrorState error={agenda.error} onRetry={() => void agenda.refetch()} /> : rows.length === 0 ?
          <p className="text-sm text-slate-600 dark:text-slate-300">{t('agenda.empty')}</p> :
          <ul className="divide-y divide-slate-200 dark:divide-slate-800">
            {rows.map((row) => {
              const course = courses.data?.find((item) => item.id === row.course_id)
              const kind = row.kind === 'exam' || row.kind === 'personal' ? row.kind : 'task'
              return (
                <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div className="min-w-0">
                    <p className="break-words font-medium">{row.title}</p>
                    <p className="text-sm text-slate-600 dark:text-slate-300">
                      {dateTime.format(new Date(row.due_at))} · {t(`agenda.${kind}`)}
                      {course && ` · ${pick(course, 'title')}`}
                      {row.completed && ` · ${t('agenda.done')}`}
                    </p>
                  </div>
                  <Button variant="ghost" size="sm" aria-label={t('agenda.editNamed', { name: row.title })} onClick={() => open(row)}>{t('agenda.edit')}</Button>
                </li>
              )
            })}
          </ul>}
      <Dialog open={!!editor} title={t('agenda.edit')} onClose={() => { if (!save.isPending) setEditor(null) }}>
        {editor && <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); save.mutate({ entry: editor }) }}>
          <fieldset className="space-y-3" disabled={save.isPending}>
            <Field label={t('agenda.name')}>
              {(props) => <Input {...props} required maxLength={120} value={editor.title} onChange={(e) => setEditor({ ...editor, title: e.target.value })} />}
            </Field>
            <Field label={t('agenda.kind')}>
              {(props) => <Select {...props} value={editor.kind} onChange={(e) => setEditor({ ...editor, kind: e.target.value })}>
                {kinds.map((kind) => <option value={kind} key={kind}>{t(`agenda.${kind}`)}</option>)}
              </Select>}
            </Field>
            <Field label={t('agenda.due')}>
              {(props) => <Input {...props} type="datetime-local" required value={editor.due_at} onChange={(e) => setEditor({ ...editor, due_at: e.target.value })} />}
            </Field>
            <Field label={t('agenda.priority')}>
              {(props) => <Select {...props} value={editor.priority} onChange={(e) => setEditor({ ...editor, priority: Number(e.target.value) })}>
                <option value={1}>{t('agenda.low')}</option>
                <option value={2}>{t('agenda.normal')}</option>
                <option value={3}>{t('agenda.high')}</option>
              </Select>}
            </Field>
            <Field label={t('study.linkCourse')}>
              {(props) => <Select {...props} value={editor.course_id ?? ''} onChange={(e) => setEditor({ ...editor, course_id: e.target.value || null })}>
                <option value="">{t('study.noCourse')}</option>
                {courses.data?.filter((course) => course.is_published).map((course) =>
                  <option key={course.id} value={course.id}>{pick(course, 'title')}</option>)}
              </Select>}
            </Field>
            <Checkbox label={t('agenda.done')} checked={editor.completed} onChange={(e) => setEditor({ ...editor, completed: e.target.checked })} />
          </fieldset>
          {save.isError && <InlineAlert>{describeError(save.error, t)}</InlineAlert>}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" loading={save.isPending} disabled={!editor.title.trim() || !Number.isFinite(Date.parse(editor.due_at))}>
              {t('common.save')}
            </Button>
            {agenda.data?.some((row) => row.id === editor.id) && <Button variant={deleting ? 'danger' : 'ghost'} disabled={save.isPending}
              onClick={() => deleting ? save.mutate({ entry: editor, remove: true }) : setDeleting(true)}>
              {t(deleting ? 'agenda.confirmDelete' : 'agenda.delete')}
            </Button>}
          </div>
        </form>}
      </Dialog>
    </Card>
  )
}
