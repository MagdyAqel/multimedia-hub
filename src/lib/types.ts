// Row types mirroring supabase/migrations. Regenerate a full Database type with
// `supabase gen types typescript` once the project is linked, if desired.

export type UserRole = 'student' | 'admin'
export type ResourceKind = 'lecture' | 'summary' | 'previous_exam' | 'other'
export type QuestionType = 'mcq' | 'true_false'
export type AttemptMode = 'practice' | 'exam'
export type AttemptStatus = 'in_progress' | 'submitted' | 'expired'
export type Locale = 'ar' | 'en'

export interface Profile {
  id: string
  email: string | null
  full_name: string | null
  role: UserRole
  preferred_locale: Locale
  created_at: string
}

export interface AcademicYear {
  id: number
  name_en: string
  name_ar: string
}

export interface Course {
  id: string
  code: string
  title_en: string
  title_ar: string
  description_en: string
  description_ar: string
  year_id: number
  semester: number
  color: string
  is_published: boolean
  is_demo: boolean
  created_at: string
  updated_at: string
}

export interface Chapter {
  id: string
  course_id: string
  title_en: string
  title_ar: string
  sort_order: number
  is_published: boolean
}

export interface Resource {
  id: string
  course_id: string
  chapter_id: string | null
  kind: ResourceKind
  title_en: string
  title_ar: string
  description: string
  file_path: string | null
  external_url: string | null
  file_name: string | null
  mime_type: string | null
  file_size: number | null
  exam_year: number | null
  sort_order: number
  is_published: boolean
  created_at: string
}

export interface Quiz {
  id: string
  course_id: string
  chapter_id: string | null
  title_en: string
  title_ar: string
  description: string
  time_limit_seconds: number | null
  questions_per_attempt: number | null
  shuffle_questions: boolean
  shuffle_options: boolean
  allow_practice: boolean
  is_published: boolean
  created_at: string
}

/** Admin-only: full question with answer key. */
export interface QuestionWithKey {
  id: string
  quiz_id: string
  type: QuestionType
  prompt: string
  explanation: string
  points: number
  sort_order: number
  question_options: { id: string; label: string; is_correct: boolean; sort_order: number }[]
}

export interface QuizAttemptRow {
  id: string
  user_id: string
  quiz_id: string
  mode: AttemptMode
  status: AttemptStatus
  started_at: string
  deadline_at: string | null
  submitted_at: string | null
  score: number | null
  max_score: number | null
  correct_count: number | null
  question_count: number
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
