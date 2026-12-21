export interface GradeItem {
  name: string
  weight: string
  attempts: string
  maximum: string
  method: 'highest' | 'average'
}

export interface GradeCourse {
  name: string
  credits: string
  points: string
}

export const newGradeItem = (): GradeItem => ({
  name: '', weight: '', attempts: '', maximum: '100', method: 'highest',
})

export function numberField(value: string): number | null {
  const normalized = value.trim().replace(/[٠-٩۰-۹]/g, (digit) => String(digit.charCodeAt(0) - (digit >= '۰' ? 1776 : 1632))).replace('٫', '.')
  return /^\d+(?:\.\d+)?$/.test(normalized) && Number.isFinite(Number(normalized)) ? Number(normalized) : null
}

export function calculateGrade(items: GradeItem[], targetText: string) {
  let earned = 0
  let totalWeight = 0
  let remaining = 0
  let invalid = false
  for (const item of items) {
    if (!item.name.trim() && !item.weight.trim() && !item.attempts.trim()) continue
    const weight = numberField(item.weight)
    const maximum = numberField(item.maximum)
    const scores = item.attempts.trim() ? item.attempts.split(/[,،]/).map(numberField) : []
    if (weight === null || weight <= 0 || weight > 100 || maximum === null || maximum <= 0 ||
      scores.some((score) => score === null || score > maximum)) {
      invalid = true
      continue
    }
    totalWeight += weight
    if (scores.length === 0) {
      remaining += weight
      continue
    }
    const grades = scores.filter((score) => score !== null)
    const score = item.method === 'highest' ? Math.max(...grades) :
      grades.reduce((sum, mark) => sum + mark, 0) / grades.length
    earned += score / maximum * weight
  }
  invalid ||= totalWeight > 100 + 1e-8
  const ungraded = remaining + Math.max(0, 100 - totalWeight)
  const target = numberField(targetText)
  const required = target !== null && target <= 100 && ungraded > 1e-8 ? Math.max(0, target - earned) / ungraded * 100 : null
  return { invalid, earned, remaining: ungraded, required, targetInvalid: targetText.trim() !== '' && (target === null || target > 100) }
}

export function calculateGpa(courses: GradeCourse[], scaleText: string, priorGpaText: string, priorHoursText: string) {
  const scale = numberField(scaleText)
  const prior = numberField(priorGpaText)
  const priorHours = numberField(priorHoursText)
  let credits = 0
  let points = 0
  let invalid = scale === null || scale <= 0 || priorHours === null || prior === null || prior > scale ||
    (priorHours === 0 && prior > 0)
  for (const course of courses) {
    if (!course.credits && !course.points) continue
    const hours = numberField(course.credits)
    const grade = numberField(course.points)
    if (hours === null || hours <= 0 || grade === null || scale === null || grade > scale) {
      invalid = true
      continue
    }
    credits += hours
    points += hours * grade
  }
  const combinedHours = credits + (priorHours ?? 0)
  return {
    invalid,
    semester: credits > 0 ? points / credits : null,
    cumulative: combinedHours > 0 ? (points + (prior ?? 0) * (priorHours ?? 0)) / combinedHours : null,
  }
}

export function focusRemaining(deadline: number | null, pausedMs: number, now: number) {
  return deadline === null ? pausedMs : Math.max(0, deadline - now)
}
