import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useCourses } from '../../api/catalog'
import { Button, Card, ErrorState, Field, InlineAlert, Input, LoadingState, Select } from '../../components/ui'
import { unwrap } from '../../lib/errors'
import { useI18n } from '../../lib/i18n'
import { focusRemaining, numberField } from '../../lib/studyTools'
import { useAgendaTasks } from './Agenda'
import { supabase } from '../../lib/supabase'

const modes = ['focus', 'short', 'long'] as const
type Mode = typeof modes[number]
type Durations = Record<Mode, number>
type Timer = {
  mode: Mode
  pausedMs: number
  deadline: number | null
  id: string | null
  course: string
  agenda: string
  durations: Durations
}

const defaults: Durations = { focus: 25, short: 5, long: 15 }
const fresh = (): Timer => ({ mode: 'focus', pausedMs: 25 * 60_000, deadline: null, id: null, course: '', agenda: '', durations: defaults })
const maxMinutes = 180
const validMinutes = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= maxMinutes

function restore(key: string): Timer {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null') as Timer | null
    if (saved && modes.includes(saved.mode) && modes.every((mode) => validMinutes(saved.durations?.[mode])) &&
      Number.isFinite(saved.pausedMs) && saved.pausedMs >= 0 && saved.pausedMs <= maxMinutes * 60_000 &&
      (saved.deadline === null || (Number.isFinite(saved.deadline) && typeof saved.id === 'string')) &&
      (saved.id === null || typeof saved.id === 'string') && typeof saved.course === 'string') return { ...saved, agenda: typeof saved.agenda === 'string' ? saved.agenda : '' }
  } catch { /* Corrupt or unavailable storage falls back to an idle timer. */ }
  return fresh()
}

export default function Focus({ userId }: { userId: string }) {
  const { t, pick, locale, formatDate } = useI18n()
  const queryClient = useQueryClient()
  const key = 'mmhub:focus:' + userId
  const [timer, setTimer] = useState(() => restore(key))
  const [now, setNow] = useState(Date.now)
  const [storageError, setStorageError] = useState(false)
  const [notification, setNotification] = useState(() =>
    typeof Notification === 'undefined' ? 'unavailable' : Notification.permission,
  )
  const courses = useCourses()
  const tasks = useAgendaTasks(userId)
  const queryKey = ['me', 'focus-history', userId]
  const history = useQuery({
    queryKey,
    queryFn: async () => {
      const oldest = new Date()
      oldest.setHours(0, 0, 0, 0)
      oldest.setDate(oldest.getDate() - 29)
      return unwrap(await supabase.from('student_focus_sessions')
        .select('id, course_id, duration_seconds, completed_at').eq('user_id', userId)
        .gte('completed_at', oldest.toISOString()).order('completed_at', { ascending: false }).limit(1000))
    },
  })
  const save = useMutation({
    mutationFn: async ({ id, deadline, course, agenda, durations }: Timer) => {
      if (!id || deadline === null) return
      const write = (agendaId: string | null) => supabase.from('student_focus_sessions').upsert({
        user_id: userId, id, completed_at: new Date(deadline).toISOString(),
        course_id: course || null, agenda_id: agendaId, duration_seconds: durations.focus * 60,
      }, { onConflict: 'user_id,id', ignoreDuplicates: true })
      const result = await write(agenda || null)
      if (result.error?.code === '23503' && agenda) {
        // A task can be removed while a focus session is in progress.
        const retry = await write(null)
        if (retry.error) throw retry.error
      } else if (result.error) throw result.error
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey }),
  })

  function update(next: Timer) {
    setTimer(next)
    try {
      localStorage.setItem(key, JSON.stringify(next))
      setStorageError(false)
    } catch {
      setStorageError(true)
    }
  }

  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === key) {
        setTimer(restore(key))
        setNow(Date.now())
      }
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [key])

  const ms = focusRemaining(timer.deadline, timer.pausedMs, now)
  const ended = timer.deadline !== null && ms === 0
  const ticking = timer.deadline !== null && !ended
  const seconds = Math.ceil(ms / 1000)
  const display = [Math.floor(seconds / 60), seconds % 60].map((value) => String(value).padStart(2, '0')).join(':')
  const { mutate } = save

  useEffect(() => {
    if (!ticking) return
    const tick = window.setInterval(() => setNow(Date.now()), 250)
    return () => window.clearInterval(tick)
  }, [ticking])

  useEffect(() => {
    if (!ended) return
    if (timer.mode === 'focus') mutate(timer)
    if (notification === 'granted' && typeof Notification !== 'undefined') {
      try {
        new Notification(t('study.finished'), { tag: 'mmhub-' + timer.id })
      } catch { /* The visible completion message remains available. */ }
    }
    // Each completed timer reports once per mounted view. The DB key deduplicates retries and tabs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ended, timer.id])

  function reset(mode: Mode) {
    save.reset()
    update({ ...timer, mode, id: null, deadline: null, pausedMs: timer.durations[mode] * 60_000 })
  }

  function startOrPause() {
    const current = Date.now()
    setNow(current)
    if (ticking) {
      // Let an elapsed interval complete even if it expires between two display ticks.
      if (timer.deadline !== null && timer.deadline <= current) return
      update({ ...timer, deadline: null, pausedMs: focusRemaining(timer.deadline, timer.pausedMs, current) })
      return
    }
    const duration = ended ? timer.durations[timer.mode] * 60_000 : timer.pausedMs
    save.reset()
    update({ ...timer, deadline: current + duration, pausedMs: duration, id: ended || !timer.id ? crypto.randomUUID() : timer.id })
  }

  const configurable = timer.id === null
  const recorded = history.data ?? []
  const total = (days: number) => {
    const start = new Date(now)
    start.setHours(0, 0, 0, 0)
    start.setDate(start.getDate() - days + 1)
    const seconds = recorded.reduce((sum, row) => Date.parse(row.completed_at) >= +start ? sum + row.duration_seconds : sum, 0)
    return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(seconds / 3600)
  }

  return (
    <div className="space-y-4">
      <Card className="max-w-2xl space-y-4 p-4 sm:p-6">
        <fieldset disabled={ticking || save.isPending} className="space-y-2">
          <legend className="mb-2 text-sm font-semibold">{t('study.mode')}</legend>
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            {modes.map((mode) => (
              <label className="flex items-center gap-2 text-sm" key={mode}>
                <input type="radio" name="focus-mode" checked={timer.mode === mode} onChange={() => reset(mode)} />
                {t(`study.${mode}`)}
              </label>
            ))}
          </div>
        </fieldset>
        <p className="text-5xl font-semibold tabular-nums" role="timer" dir="ltr">{display}</p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={startOrPause} disabled={save.isPending || (ended && save.isError)}>
            {t(ticking ? 'study.pause' : timer.id && !ended ? 'study.resume' : 'study.start')}
          </Button>
          <Button variant="secondary" onClick={() => reset(timer.mode)} disabled={timer.id === null || save.isPending || (ended && save.isError)}>
            {t('study.reset')}
          </Button>
        </div>
        {ended && <InlineAlert tone="success">{t('study.finished')}</InlineAlert>}
        {save.isError && <ErrorState error={save.error} onRetry={() => mutate(timer)} />}
        {storageError && <InlineAlert>{t('study.storageError')}</InlineAlert>}
        <details className="space-y-3 border-t border-slate-200 pt-3 dark:border-slate-800">
          <summary className="cursor-pointer text-sm font-semibold">{t('study.options')}</summary>
          <div className="grid gap-3 sm:grid-cols-3">
            {modes.map((mode) => (
              <Field key={mode} label={t(`study.${mode}`)} hint={t('study.minutes')}>
                {(props) => <Input key={timer.durations[mode]} {...props} inputMode="numeric" defaultValue={String(timer.durations[mode])}
                  maxLength={3} disabled={!configurable} onBlur={(event) => {
                    const minutes = numberField(event.target.value)
                    if (!validMinutes(minutes)) {
                      event.target.value = String(timer.durations[mode])
                      return
                    }
                    update({ ...timer, durations: { ...timer.durations, [mode]: minutes },
                      pausedMs: mode === timer.mode ? minutes * 60_000 : timer.pausedMs })
                  }} />}
              </Field>
            ))}
          </div>
          <Field label={t('study.linkCourse')}>
            {(props) => <Select {...props} value={timer.course} disabled={!configurable} onChange={(event) => update({ ...timer, course: event.target.value })}>
              <option value="">{t('study.noCourse')}</option>
              {courses.data?.filter((course) => course.is_published).map((course) =>
                <option key={course.id} value={course.id}>{pick(course, 'title')}</option>)}
            </Select>}
          </Field>
          <Field label={t('agenda.linkTask')}>
            {(props) => <Select {...props} value={timer.agenda} disabled={!configurable} onChange={(event) => update({ ...timer, agenda: event.target.value })}>
              <option value="">{t('agenda.noTask')}</option>
              {!!timer.agenda && !tasks.data?.some((task) => task.id === timer.agenda) &&
                <option value={timer.agenda}>{t('agenda.previousTask')}</option>}
              {tasks.data?.map((task) => <option key={task.id} value={task.id}>{task.title}</option>)}
            </Select>}
          </Field>
          {notification === 'default' && <Button variant="secondary" onClick={async () => setNotification(await Notification.requestPermission())}>
            {t('study.enableAlerts')}
          </Button>}
          <p className="text-sm text-slate-600 dark:text-slate-300">{t('study.alertLimits')}</p>
        </details>
      </Card>
      <Card className="space-y-3 p-4 sm:p-6">
        <h2 className="text-lg font-semibold">{t('study.history')}</h2>
        {history.isPending ? <LoadingState rows={2} /> : history.isError ?
          <ErrorState error={history.error} onRetry={() => void history.refetch()} /> : (
            <>
              <p className="text-sm">{t('study.focusTotals', { day: total(1), week: total(7), month: total(30) })}</p>
              {recorded.length === 0 && <p className="text-sm">{t('study.noHistory')}</p>}
              <ul className="divide-y divide-slate-200 dark:divide-slate-800">
                {recorded.slice(0, 10).map((row) => {
                  const course = courses.data?.find((item) => item.id === row.course_id)
                  return <li className="flex flex-wrap justify-between gap-x-4 py-2 text-sm" key={row.id}>
                    <span>{formatDate(row.completed_at)}{course && ` · ${pick(course, 'title')}`}</span>
                    <span>{t('study.sessionMinutes', { n: row.duration_seconds / 60 })}</span>
                  </li>
                })}
              </ul>
            </>
          )}
      </Card>
    </div>
  )
}
