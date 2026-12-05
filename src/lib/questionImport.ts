import Papa from 'papaparse'
import type { QuestionType } from './types'

export interface ImportOption {
  label: string
  is_correct: boolean
}

export interface ImportQuestion {
  type: QuestionType
  prompt: string
  explanation: string
  points: number
  options: ImportOption[]
}

export interface ImportIssue {
  /** 1-based row (CSV data row, or JSON array index + 1). */
  row: number
  message: string
}

export interface ImportResult {
  questions: ImportQuestion[]
  errors: ImportIssue[]
}

export const MAX_IMPORT_QUESTIONS = 1000
const LETTERS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const
const TRUE_WORDS = ['true', 't', 'yes', '1', 'صح', 'صحيح', 'نعم']
const FALSE_WORDS = ['false', 'f', 'no', '0', 'خطأ', 'خطا', 'لا']

export const CSV_TEMPLATE =
  'type,prompt,option_a,option_b,option_c,option_d,correct,explanation,points\n' +
  'mcq,"Which of these is a continuous medium?",Text,Image,Video,Vector graphic,C,"Video changes over time.",1\n' +
  'true_false,"JPEG is a lossless format.",,,,,false,"Baseline JPEG is lossy.",1\n'

function normalizeType(value: unknown): QuestionType | null {
  const v = String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\s/-]+/g, '_')
  if (['mcq', 'multiple_choice', 'multiplechoice', 'choice'].includes(v)) return 'mcq'
  if (['true_false', 'truefalse', 'tf', 'boolean'].includes(v)) return 'true_false'
  return null
}

function parseBool(value: unknown): boolean | null {
  const v = String(value ?? '').trim().toLowerCase()
  if (TRUE_WORDS.includes(v)) return true
  if (FALSE_WORDS.includes(v)) return false
  return null
}

function parsePoints(value: unknown): number | string {
  if (value === undefined || value === null || String(value).trim() === '') return 1
  const n = Number(value)
  if (!Number.isInteger(n) || n < 1 || n > 100) return 'points must be a whole number between 1 and 100'
  return n
}

/** Resolve which option is correct from a letter (A), 1-based index (1) or the option text. */
function resolveCorrectIndex(correct: unknown, labels: string[]): number {
  const raw = String(correct ?? '').trim()
  if (!raw) return -1
  const letter = LETTERS.indexOf(raw.toLowerCase() as (typeof LETTERS)[number])
  if (raw.length === 1 && letter >= 0) return letter
  if (/^\d+$/.test(raw)) return Number(raw) - 1
  return labels.findIndex((l) => l.trim().toLowerCase() === raw.toLowerCase())
}

/** Validate a normalized question; same rules as the database function. */
export function validateQuestion(q: ImportQuestion): string[] {
  const problems: string[] = []
  if (!q.prompt.trim()) problems.push('prompt is required')
  if (q.prompt.length > 2000) problems.push('prompt is longer than 2000 characters')
  if (q.type === 'true_false' && q.options.length !== 2) problems.push('true/false questions need exactly 2 options')
  if (q.type === 'mcq' && (q.options.length < 2 || q.options.length > 8))
    problems.push('multiple-choice questions need 2 to 8 options')
  if (q.options.some((o) => !o.label.trim())) problems.push('option labels cannot be empty')
  const correct = q.options.filter((o) => o.is_correct).length
  if (correct !== 1) problems.push('exactly one option must be correct')
  if (!Number.isInteger(q.points) || q.points < 1 || q.points > 100) problems.push('points must be between 1 and 100')
  return problems
}

function finish(rows: Array<ImportQuestion | string[]>, extraErrors: ImportIssue[] = []): ImportResult {
  const questions: ImportQuestion[] = []
  const errors: ImportIssue[] = [...extraErrors]
  rows.forEach((entry, i) => {
    if (Array.isArray(entry)) {
      entry.forEach((message) => errors.push({ row: i + 1, message }))
      return
    }
    const problems = validateQuestion(entry)
    if (problems.length) problems.forEach((message) => errors.push({ row: i + 1, message }))
    else questions.push(entry)
  })
  if (rows.length > MAX_IMPORT_QUESTIONS) {
    errors.push({ row: 0, message: `at most ${MAX_IMPORT_QUESTIONS} questions per import` })
  }
  if (rows.length === 0 && errors.length === 0) errors.push({ row: 0, message: 'the file contains no questions' })
  return { questions, errors }
}

/** Parse the CSV template format. */
export function parseQuestionsCsv(text: string): ImportResult {
  const parsed = Papa.parse<Record<string, string>>(text.replace(/^﻿/, ''), {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim().toLowerCase(),
  })
  const headerErrors: ImportIssue[] = []
  const fields = parsed.meta.fields ?? []
  for (const required of ['type', 'prompt', 'correct']) {
    if (!fields.includes(required)) headerErrors.push({ row: 0, message: `missing column "${required}"` })
  }
  if (headerErrors.length) return { questions: [], errors: headerErrors }

  const rows = parsed.data.map((record): ImportQuestion | string[] => {
    const type = normalizeType(record.type)
    if (!type) return [`unknown type "${record.type ?? ''}" (use mcq or true_false)`]
    const points = parsePoints(record.points)
    if (typeof points === 'string') return [points]

    let labels = LETTERS.map((l) => (record[`option_${l}`] ?? '').trim()).filter(Boolean)
    let correctIndex: number
    if (type === 'true_false') {
      if (labels.length === 0) labels = ['True', 'False']
      const b = parseBool(record.correct)
      correctIndex = b === null ? resolveCorrectIndex(record.correct, labels) : b ? 0 : 1
    } else {
      correctIndex = resolveCorrectIndex(record.correct, labels)
    }
    if (correctIndex < 0 || correctIndex >= labels.length) {
      return [`cannot match correct answer "${record.correct ?? ''}" to an option`]
    }
    return {
      type,
      prompt: (record.prompt ?? '').trim(),
      explanation: (record.explanation ?? '').trim(),
      points,
      options: labels.map((label, i) => ({ label, is_correct: i === correctIndex })),
    }
  })
  return finish(rows)
}

interface RawJsonQuestion {
  type?: unknown
  prompt?: unknown
  question?: unknown
  explanation?: unknown
  points?: unknown
  options?: unknown
  correct?: unknown
  answer?: unknown
}

/** Parse JSON: an array (or { questions: [...] }) of question objects. */
export function parseQuestionsJson(text: string): ImportResult {
  let data: unknown
  try {
    data = JSON.parse(text.replace(/^﻿/, ''))
  } catch (e) {
    return { questions: [], errors: [{ row: 0, message: `invalid JSON: ${(e as Error).message}` }] }
  }
  const list = Array.isArray(data)
    ? data
    : data && typeof data === 'object' && Array.isArray((data as { questions?: unknown }).questions)
      ? (data as { questions: unknown[] }).questions
      : null
  if (!list) return { questions: [], errors: [{ row: 0, message: 'expected an array of questions' }] }

  const rows = list.map((item): ImportQuestion | string[] => {
    if (!item || typeof item !== 'object') return ['each question must be an object']
    const raw = item as RawJsonQuestion
    const type = normalizeType(raw.type)
    if (!type) return [`unknown type "${String(raw.type ?? '')}" (use mcq or true_false)`]
    const points = parsePoints(raw.points)
    if (typeof points === 'string') return [points]
    const prompt = String(raw.prompt ?? raw.question ?? '').trim()
    const explanation = String(raw.explanation ?? '').trim()
    const correct = raw.correct ?? raw.answer

    let options: ImportOption[] = []
    if (Array.isArray(raw.options) && raw.options.length > 0) {
      if (raw.options.every((o) => typeof o === 'string' || typeof o === 'number')) {
        const labels = raw.options.map((o) => String(o).trim())
        const idx =
          typeof correct === 'number' ? correct : resolveCorrectIndex(correct, labels)
        options = labels.map((label, i) => ({ label, is_correct: i === idx }))
      } else {
        options = raw.options.map((o) => {
          const obj = (o ?? {}) as { label?: unknown; text?: unknown; is_correct?: unknown; correct?: unknown }
          return {
            label: String(obj.label ?? obj.text ?? '').trim(),
            is_correct: obj.is_correct === true || obj.correct === true,
          }
        })
      }
    } else if (type === 'true_false') {
      const b = typeof correct === 'boolean' ? correct : parseBool(correct)
      if (b === null) return ['true/false questions need "correct": true or false']
      options = [
        { label: 'True', is_correct: b },
        { label: 'False', is_correct: !b },
      ]
    }
    return { type, prompt, explanation, points, options }
  })
  return finish(rows)
}

export function parseQuestionsFile(fileName: string, text: string): ImportResult {
  return fileName.toLowerCase().endsWith('.json') ? parseQuestionsJson(text) : parseQuestionsCsv(text)
}
