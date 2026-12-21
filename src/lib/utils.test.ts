import { describe, expect, it } from 'vitest'
import { readEnv } from './env'
import { describeError, errorCode, unwrap } from './errors'
import { extensionOf, fileBadge, officeViewerUrl, previewKind } from './files'
import { formatBytes, formatDuration, percent, sanitizeFileName } from './format'
import { translate } from './i18n'
import { clockOffset, remainingSeconds, timerTone } from './quizTimer'
import { buildIlikeOr, sanitizeSearchTerm } from './search'
import { rankCourseProgress, computeStudentStats } from './stats'
import type { QuizAttemptRow } from './types'

const t = (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) => translate('en', key, vars)

describe('format', () => {
  it('formats durations', () => {
    expect(formatDuration(0)).toBe('0:00')
    expect(formatDuration(65)).toBe('1:05')
    expect(formatDuration(3725)).toBe('1:02:05')
    expect(formatDuration(-5)).toBe('0:00')
  })
  it('formats sizes', () => {
    expect(formatBytes(null)).toBe('')
    expect(formatBytes(500)).toBe('500 B')
    expect(formatBytes(1536)).toBe('1.5 KB')
    expect(formatBytes(50 * 1024 * 1024)).toBe('50 MB')
  })
  it('computes percentages safely', () => {
    expect(percent(3, 4)).toBe(75)
    expect(percent(0, 0)).toBe(0)
    expect(percent(null, 10)).toBe(0)
  })
  it('sanitizes file names for storage paths', () => {
    expect(sanitizeFileName('My Lecture (1).PDF')).toBe('My-Lecture-1.pdf')
    expect(sanitizeFileName('../../etc/passwd')).not.toContain('/')
    expect(sanitizeFileName('محاضرة.pptx')).toMatch(/\.pptx$/)
  })
})

describe('files', () => {
  it('detects preview kinds', () => {
    expect(previewKind('application/pdf', null)).toBe('pdf')
    expect(previewKind(null, '/demo/x.pptx')).toBe('office')
    expect(previewKind('image/png', 'a.png')).toBe('image')
    expect(previewKind('application/zip', 'a.zip')).toBe('none')
    expect(extensionOf('a.b.PDF?x=1')).toBe('pdf')
    expect(fileBadge(null, 'slides.pptx')).toBe('PPTX')
  })
  it('encodes the office viewer URL', () => {
    expect(officeViewerUrl('https://x.test/a b.pptx?token=1&b=2')).toBe(
      'https://view.officeapps.live.com/op/embed.aspx?src=https%3A%2F%2Fx.test%2Fa%20b.pptx%3Ftoken%3D1%26b%3D2',
    )
  })
})

describe('search', () => {
  it('strips PostgREST filter syntax from user input', () => {
    expect(sanitizeSearchTerm('  a,b(c)*%  ')).toBe('a b c')
    expect(buildIlikeOr('lecture 1', ['title_en', 'title_ar'])).toBe('title_en.ilike.*lecture 1*,title_ar.ilike.*lecture 1*')
    expect(buildIlikeOr(' ,() ', ['x'])).toBeNull()
    expect(buildIlikeOr('ملخص', ['title_ar'])).toBe('title_ar.ilike.*ملخص*')
  })
})

describe('quiz timer', () => {
  it('corrects for clock skew between client and server', () => {
    const client = Date.parse('2026-01-01T10:00:00Z')
    const offset = clockOffset('2026-01-01T10:00:30Z', client) // server is 30 s ahead
    expect(offset).toBe(30_000)
    expect(remainingSeconds('2026-01-01T10:05:00Z', offset, client)).toBe(270)
    expect(remainingSeconds('2026-01-01T09:00:00Z', offset, client)).toBe(0)
    expect(remainingSeconds(null, offset, client)).toBeNull()
  })
  it('chooses a tone', () => {
    expect(timerTone(500, 600)).toBe('normal')
    expect(timerTone(120, 600)).toBe('warning')
    expect(timerTone(20, 600)).toBe('danger')
    expect(timerTone(null, null)).toBe('normal')
  })
})

describe('errors', () => {
  it('maps server error codes to translated messages', () => {
    expect(errorCode({ message: 'TIME_UP' })).toBe('TIME_UP')
    expect(errorCode(new Error('something else'))).toBeNull()
    expect(describeError({ message: 'TIME_UP' }, t)).toBe('Time is up for this exam.')
    expect(describeError(new TypeError('Failed to fetch'), t)).toMatch(/Network error/)
    expect(describeError({ message: 'INVALID_QUESTION: row 2: bad' }, t)).toBe('row 2: bad')
  })
  it('unwraps Supabase results', () => {
    expect(unwrap({ data: 1, error: null })).toBe(1)
    expect(() => unwrap({ data: null, error: { message: 'FORBIDDEN' } })).toThrow('FORBIDDEN')
  })
})

describe('env', () => {
  it('requires both public variables and rejects placeholders', () => {
    expect(readEnv({})).toBeNull()
    expect(readEnv({ VITE_SUPABASE_URL: 'https://your-project-ref.supabase.co', VITE_SUPABASE_ANON_KEY: 'k' })).toBeNull()
    expect(readEnv({ VITE_SUPABASE_URL: 'ftp://x', VITE_SUPABASE_ANON_KEY: 'k' })).toBeNull()
    expect(readEnv({ VITE_SUPABASE_URL: 'https://abc.supabase.co', VITE_SUPABASE_ANON_KEY: ' k ' })).toEqual({
      supabaseUrl: 'https://abc.supabase.co',
      supabaseAnonKey: 'k',
    })
  })
})

describe('stats', () => {
  const row = (id: string, score: number | null, max: number | null, status: QuizAttemptRow['status'], day: number): QuizAttemptRow => ({
    id,
    user_id: 'u',
    quiz_id: 'q',
    mode: 'exam',
    status,
    started_at: `2026-01-${String(day).padStart(2, '0')}T10:00:00Z`,
    submitted_at: status === 'in_progress' ? null : `2026-01-${String(day).padStart(2, '0')}T10:10:00Z`,
    deadline_at: null,
    score,
    max_score: max,
    correct_count: null,
    question_count: 5,
  })

  it('aggregates graded attempts only', () => {
    const s = computeStudentStats([
      row('b', 5, 10, 'submitted', 2),
      row('a', 10, 10, 'expired', 1),
      row('c', null, null, 'in_progress', 3),
    ])
    expect(s.attempts).toBe(2)
    expect(s.averagePercent).toBe(75)
    expect(s.bestPercent).toBe(100)
    expect(s.trend.map((p) => p.id)).toEqual(['a', 'b'])
    expect(s.inProgress.map((a) => a.id)).toEqual(['c'])
  })

  it('handles no attempts', () => {
    expect(computeStudentStats([])).toMatchObject({ attempts: 0, averagePercent: 0, bestPercent: 0, trend: [] })
  })

  it('computes course progress for started courses', () => {
    const p = rankCourseProgress([
      { course_id: 'c1', done: 1, total: 2 },
      { course_id: 'c2', done: 0, total: 1 },
      { course_id: 'c3', done: 2, total: 2 },
    ])
    expect(p).toEqual([
      { course_id: 'c3', done: 2, total: 2, percent: 100 },
      { course_id: 'c1', done: 1, total: 2, percent: 50 },
    ])
  })
})
