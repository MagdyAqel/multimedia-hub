import { useQuery } from '@tanstack/react-query'
import { env } from '../lib/env'
import { unwrap, unwrapRpc } from '../lib/errors'
import { supabase } from '../lib/supabase'
import type { AnswerResult, AttemptMode, AttemptPayload, AttemptReview, AttemptSummary } from '../lib/types'

/** All quiz state transitions go through server-side RPCs (see quiz_functions migration). */
export const quizApi = {
  async start(quizId: string, mode: AttemptMode) {
    return unwrapRpc<AttemptPayload>(await supabase.rpc('start_quiz_attempt', { p_quiz_id: quizId, p_mode: mode }))
  },
  async startMistakes(quizId: string) {
    return unwrapRpc<AttemptPayload>(await supabase.rpc('start_mistakes_practice', { p_quiz_id: quizId }))
  },
  async get(attemptId: string) {
    return unwrapRpc<AttemptPayload>(await supabase.rpc('get_attempt', { p_attempt_id: attemptId }))
  },
  async answer(attemptId: string, questionId: string, optionId: string) {
    return unwrapRpc<AnswerResult>(
      await supabase.rpc('answer_question', {
        p_attempt_id: attemptId,
        p_question_id: questionId,
        p_option_id: optionId,
      }),
    )
  },
  async submit(attemptId: string) {
    return unwrapRpc<AttemptSummary>(await supabase.rpc('submit_quiz_attempt', { p_attempt_id: attemptId }))
  },
  async review(attemptId: string) {
    return unwrapRpc<AttemptReview>(await supabase.rpc('get_attempt_review', { p_attempt_id: attemptId }))
  },
}

export function useAttemptQuestionMedia(attemptId: string | undefined, questionId?: string) {
  return useQuery({
    queryKey: ['me', 'attempt-question-media', attemptId, questionId],
    enabled: !!attemptId,
    // The Storage signer grants access for ten minutes.
    staleTime: 8 * 60_000,
    retry: false,
    queryFn: async () => {
      const rows = unwrap(await supabase.rpc('get_attempt_question_media', {
        p_attempt_id: attemptId!, p_question_id: questionId,
      }))
      return Object.fromEntries(rows.map(({ question_id, signed_url }) => [
        question_id, new URL(signed_url, env?.supabaseUrl).href,
      ]))
    },
  })
}
