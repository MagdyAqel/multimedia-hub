import { unwrap } from '../lib/errors'
import { supabase } from '../lib/supabase'
import type { AnswerResult, AttemptMode, AttemptPayload, AttemptReview, AttemptSummary } from '../lib/types'

/** All quiz state transitions go through server-side RPCs (see quiz_functions migration). */
export const quizApi = {
  async start(quizId: string, mode: AttemptMode) {
    return unwrap<AttemptPayload>(await supabase.rpc('start_quiz_attempt', { p_quiz_id: quizId, p_mode: mode }))
  },
  async startMistakes(quizId: string) {
    return unwrap<AttemptPayload>(await supabase.rpc('start_mistakes_practice', { p_quiz_id: quizId }))
  },
  async get(attemptId: string) {
    return unwrap<AttemptPayload>(await supabase.rpc('get_attempt', { p_attempt_id: attemptId }))
  },
  async answer(attemptId: string, questionId: string, optionId: string) {
    return unwrap<AnswerResult>(
      await supabase.rpc('answer_question', {
        p_attempt_id: attemptId,
        p_question_id: questionId,
        p_option_id: optionId,
      }),
    )
  },
  async submit(attemptId: string) {
    return unwrap<AttemptSummary>(await supabase.rpc('submit_quiz_attempt', { p_attempt_id: attemptId }))
  },
  async review(attemptId: string) {
    return unwrap<AttemptReview>(await supabase.rpc('get_attempt_review', { p_attempt_id: attemptId }))
  },
}
