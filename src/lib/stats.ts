import { percent } from './format'
import type { QuizAttemptRow } from './types'

export interface StudentStats {
  attempts: number
  averagePercent: number
  bestPercent: number
  /** Last N graded attempts, oldest first, as percentages. */
  trend: { id: string; percent: number; date: string }[]
  inProgress: QuizAttemptRow[]
}

export function computeStudentStats(rows: QuizAttemptRow[], trendLength = 10): StudentStats {
  const graded = rows
    .filter((a) => a.status !== 'in_progress' && a.max_score && a.max_score > 0)
    .sort((a, b) => (a.submitted_at ?? a.started_at).localeCompare(b.submitted_at ?? b.started_at))
  const percents = graded.map((a) => percent(a.score, a.max_score))
  const average = percents.length ? Math.round(percents.reduce((s, p) => s + p, 0) / percents.length) : 0
  return {
    attempts: graded.length,
    averagePercent: average,
    bestPercent: percents.length ? Math.max(...percents) : 0,
    trend: graded.slice(-trendLength).map((a) => ({
      id: a.id,
      percent: percent(a.score, a.max_score),
      date: a.submitted_at ?? a.started_at,
    })),
    inProgress: rows.filter((a) => a.status === 'in_progress'),
  }
}

/** Rank started courses from the server's aggregate rows. */
export function rankCourseProgress(rows: { course_id: string; done: number; total: number }[]) {
  return rows
    .filter((row) => row.done > 0)
    .map((row) => ({ ...row, percent: percent(row.done, row.total) }))
    .sort((a, b) => b.percent - a.percent)
}
