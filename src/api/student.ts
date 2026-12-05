import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../lib/auth'
import { unwrap, unwrapRpc } from '../lib/errors'
import { supabase } from '../lib/supabase'
import type { BookmarkedQuestion, IncorrectAnswer, Quiz, QuizAttemptRow } from '../lib/types'

export type AttemptWithQuiz = QuizAttemptRow & {
  quizzes: Pick<Quiz, 'id' | 'title_en' | 'title_ar' | 'course_id'> | null
}

export function useMyAttempts(limit = 200) {
  const { user } = useAuth()
  return useQuery({
    queryKey: ['me', 'attempts', user?.id, limit],
    enabled: !!user,
    queryFn: async () =>
      unwrap(
        await supabase
          .from('quiz_attempts')
          .select(
            'id,user_id,quiz_id,mode,status,started_at,deadline_at,submitted_at,score,max_score,correct_count,question_count,quizzes(id,title_en,title_ar,course_id)',
          )
          .eq('user_id', user!.id)
          .order('started_at', { ascending: false })
          .limit(limit),
      ),
  })
}

export function useMyCompletedResources() {
  const { user } = useAuth()
  return useQuery({
    queryKey: ['me', 'progress', user?.id],
    enabled: !!user,
    queryFn: async () => {
      const rows = unwrap(
        await supabase.from('resource_progress').select('resource_id').eq('user_id', user!.id),
      )
      return new Set(rows.map((r) => r.resource_id))
    },
  })
}

export function useMyProgress() {
  const { user } = useAuth()
  return useQuery({
    queryKey: ['me', 'progress', user?.id, 'totals'],
    enabled: !!user,
    queryFn: async () => unwrap(await supabase.rpc('get_my_progress')),
  })
}

export function useMyCourseCompletionCount(courseId: string | undefined) {
  const { user } = useAuth()
  return useQuery({
    queryKey: ['me', 'progress', user?.id, courseId],
    enabled: !!user && !!courseId,
    queryFn: async () => {
      const { count, error } = await supabase.from('resources')
        .select('resource_progress!inner(user_id)', { count: 'exact', head: true })
        .eq('course_id', courseId!)
        .eq('resource_progress.user_id', user!.id)
      if (error) throw error
      return count ?? 0
    },
  })
}

export function useMyResourceBookmarks() {
  const { user } = useAuth()
  return useQuery({
    queryKey: ['me', 'resource-bookmarks', user?.id],
    enabled: !!user,
    queryFn: async () => {
      const rows = unwrap(
        await supabase.from('resource_bookmarks').select('resource_id').eq('user_id', user!.id),
      )
      return new Set(rows.map((r) => r.resource_id))
    },
  })
}

/** Generic toggle for (user_id, <fk>) membership tables. */
function useToggle(table: 'resource_progress' | 'resource_bookmarks' | 'question_bookmarks', keys: string[][]) {
  const { user } = useAuth()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, on }: { id: string; on: boolean }) => {
      if (!user) throw new Error('NOT_AUTHENTICATED')
      if (on) {
        const options = { ignoreDuplicates: true }
        const { error } = table === 'question_bookmarks'
          ? await supabase.from(table).upsert({ user_id: user.id, question_id: id }, options)
          : await supabase.from(table).upsert({ user_id: user.id, resource_id: id }, options)
        if (error) throw error
      } else {
        const { error } = table === 'question_bookmarks'
          ? await supabase.from(table).delete().eq('user_id', user.id).eq('question_id', id)
          : await supabase.from(table).delete().eq('user_id', user.id).eq('resource_id', id)
        if (error) throw error
      }
    },
    onSettled: () => Promise.all(keys.map((k) => qc.invalidateQueries({ queryKey: k }))),
  })
}

export const useToggleResourceDone = () => useToggle('resource_progress', [['me', 'progress']])
export const useToggleResourceBookmark = () =>
  useToggle('resource_bookmarks', [['me', 'resource-bookmarks'], ['resources', 'pages', 'bookmarks']])
export const useToggleQuestionBookmark = () =>
  useToggle('question_bookmarks', [['me', 'question-bookmarks']])

export function useIncorrectAnswers() {
  const { user } = useAuth()
  return useQuery({
    queryKey: ['me', 'incorrect', user?.id],
    enabled: !!user,
    queryFn: async () => unwrapRpc<IncorrectAnswer[]>(await supabase.rpc('get_incorrect_answers', { p_limit: 100 })),
  })
}

export function useBookmarkedQuestions() {
  const { user } = useAuth()
  return useQuery({
    queryKey: ['me', 'question-bookmarks', user?.id],
    enabled: !!user,
    queryFn: async () => unwrapRpc<BookmarkedQuestion[]>(await supabase.rpc('get_bookmarked_questions')),
  })
}
