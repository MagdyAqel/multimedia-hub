import type { Enums, Tables } from './database.types'

export type UserRole = Enums<'user_role'>
export type ResourceKind = Enums<'resource_kind'>
export type QuestionType = Enums<'question_type'>
export type AttemptMode = Enums<'attempt_mode'>
export type AttemptStatus = Enums<'attempt_status'>
export type Locale = 'ar' | 'en'

export type Profile = Tables<'profiles'>
export type AcademicYear = Tables<'academic_years'>
export type Course = Omit<Tables<'courses'>, 'created_by'>
export type Chapter = Tables<'chapters'>
export type Resource = Omit<Tables<'resources'>, 'created_by' | 'updated_at'>
export type Quiz = Tables<'quizzes'>
export type QuizAttemptRow = Omit<Tables<'quiz_attempts'>, 'question_ids'>

export type QuestionWithKey = Tables<'questions'> & {
  question_options: Pick<Tables<'question_options'>, 'id' | 'label' | 'is_correct' | 'sort_order'>[]
}

// ---- RPC payloads -----------------------------------------------------------

export interface LocalizedTitle {
  title_en: string
  title_ar: string
}

export interface PracticeFeedback {
  is_correct: boolean
  correct_option_id: string
  explanation: string
}

export interface AttemptQuestion {
  id: string
  type: QuestionType
  prompt: string
  points: number
  bookmarked: boolean
  options: { id: string; label: string }[]
  selected_option_id: string | null
  feedback: PracticeFeedback | null
}

export interface AttemptPayload {
  attempt_id: string
  quiz_id: string
  course_id: string
  mode: AttemptMode
  status: AttemptStatus
  started_at: string
  deadline_at: string | null
  server_now: string
  quiz: LocalizedTitle
  questions: AttemptQuestion[]
}

export interface AnswerResult {
  saved: boolean
  locked?: boolean
  selected_option_id: string
  is_correct?: boolean
  correct_option_id?: string
  explanation?: string
}

export interface AttemptSummary {
  attempt_id: string
  quiz_id: string
  mode: AttemptMode
  status: AttemptStatus
  score: number
  max_score: number
  correct_count: number
  question_count: number
  started_at: string
  submitted_at: string
}

export interface ReviewOption {
  id: string
  label: string
  is_correct: boolean | null
}

export interface ReviewQuestion {
  id: string
  type: QuestionType
  prompt: string
  points: number
  explanation: string
  selected_option_id: string | null
  is_correct: boolean
  bookmarked: boolean
  options: ReviewOption[]
}

export interface AttemptReview extends AttemptSummary {
  course_id: string
  quiz: LocalizedTitle
  questions: ReviewQuestion[]
}

export interface IncorrectAnswer {
  id: string
  quiz_id: string
  course_id: string
  quiz: LocalizedTitle
  type: QuestionType
  prompt: string
  explanation: string
  selected_option_id: string | null
  answered_at: string
  options: ReviewOption[]
}

export interface BookmarkedQuestion {
  id: string
  quiz_id: string
  course_id: string
  quiz: LocalizedTitle
  type: QuestionType
  prompt: string
  bookmarked_at: string
  revealed: boolean
  explanation: string | null
  options: ReviewOption[]
}
