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

export interface CourseProgress {
  courseId: string
  done: number
  total: number
  percent: number
}

/** Combine published resources per course with the student's completed resource ids. */
export function computeCourseProgress(
  resources: { id: string; course_id: string }[],
  completedIds: Set<string>,
): CourseProgress[] {
  const map = new Map<string, CourseProgress>()
  for (const r of resources) {
    const entry = map.get(r.course_id) ?? { courseId: r.course_id, done: 0, total: 0, percent: 0 }
    entry.total++
    if (completedIds.has(r.id)) entry.done++
    map.set(r.course_id, entry)
  }
  return [...map.values()]
    .map((e) => ({ ...e, percent: e.total ? Math.round((e.done / e.total) * 100) : 0 }))
    .filter((e) => e.done > 0)
    .sort((a, b) => b.percent - a.percent)
}
