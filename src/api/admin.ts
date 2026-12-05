import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../lib/auth'
import { unwrap } from '../lib/errors'
import { sanitizeFileName } from '../lib/format'
import type { ImportQuestion } from '../lib/questionImport'
import { STORAGE_BUCKET, supabase } from '../lib/supabase'
import type { Chapter, Course, Profile, QuestionType, QuestionWithKey, Quiz, Resource, UserRole } from '../lib/types'
import { RESOURCE_COLUMNS } from './catalog'

type Table = 'courses' | 'chapters' | 'resources' | 'quizzes'

/** Invalidate every cached catalogue query after an admin change. */
function useInvalidateCatalog() {
  const qc = useQueryClient()
  return () =>
    Promise.all(
      ['courses', 'course', 'chapters', 'resources', 'quizzes', 'quiz', 'quiz-counts', 'admin'].map((k) =>
        qc.invalidateQueries({ queryKey: [k] }),
      ),
    )
}

export function useUpsert<T extends { id?: string }>(table: Table) {
  const invalidate = useInvalidateCatalog()
  const { user } = useAuth()
  return useMutation({
    mutationFn: async (row: T) => {
      if (row.id) {
        const { id, ...changes } = row
        return unwrap<unknown>(await supabase.from(table).update(changes as Record<string, unknown>).eq('id', id).select().single())
      }
      const withOwner = table === 'chapters' ? row : { ...row, created_by: user?.id }
      return unwrap<unknown>(await supabase.from(table).insert(withOwner).select().single())
    },
    onSuccess: invalidate,
  })
}

export function useDelete(table: Table) {
  const invalidate = useInvalidateCatalog()
  return useMutation({
    mutationFn: async (id: string) => {
      if (table === 'resources') {
        // Remove the stored file too (if any).
        const { data } = await supabase.from('resources').select('file_path').eq('id', id).maybeSingle()
        if (data?.file_path) await supabase.storage.from(STORAGE_BUCKET).remove([data.file_path])
      }
      const { error } = await supabase.from(table).delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: invalidate,
  })
}

export function useAdminResources(courseId: string | undefined) {
  return useQuery({
    queryKey: ['admin', 'resources', courseId],
    enabled: !!courseId,
    queryFn: async () =>
      unwrap<Resource[]>(
        await supabase.from('resources').select(RESOURCE_COLUMNS).eq('course_id', courseId!).order('kind').order('sort_order'),
      ),
  })
}

export function useAdminQuizzes() {
  return useQuery({
    queryKey: ['admin', 'quizzes'],
    queryFn: async () =>
      unwrap<(Quiz & { courses: Pick<Course, 'code' | 'title_en' | 'title_ar'> | null })[]>(
        await supabase.from('quizzes').select('*,courses(code,title_en,title_ar)').order('created_at', { ascending: false }),
      ),
  })
}

/** Upload a file to Storage under courses/<courseId>/ and return its metadata. */
export async function uploadCourseFile(courseId: string, file: File) {
  const path = `courses/${courseId}/${crypto.randomUUID()}-${sanitizeFileName(file.name)}`
  const { error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .upload(path, file, { contentType: file.type || undefined, cacheControl: '3600', upsert: false })
  if (error) throw error
  return { file_path: path, file_name: file.name, mime_type: file.type || null, file_size: file.size }
}

// ---- Questions ----------------------------------------------------------------

export function useQuestionsWithKey(quizId: string | undefined) {
  return useQuery({
    queryKey: ['admin', 'questions', quizId],
    enabled: !!quizId,
    queryFn: async () =>
      unwrap<QuestionWithKey[]>(
        await supabase
          .from('questions')
          .select('*,question_options(id,label,is_correct,sort_order)')
          .eq('quiz_id', quizId!)
          .order('sort_order')
          .order('sort_order', { referencedTable: 'question_options' }),
      ),
  })
}

export interface QuestionDraft {
  id?: string
  type: QuestionType
  prompt: string
  explanation: string
  points: number
  options: { id?: string; label: string; is_correct: boolean }[]
}

export function useSaveQuestion(quizId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (q: QuestionDraft) =>
      unwrap<string>(await supabase.rpc('admin_save_question', { p_quiz_id: quizId, p_question: q })),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'questions', quizId] }),
  })
}

export function useDeleteQuestion(quizId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('questions').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'questions', quizId] }),
  })
}

export function useImportQuestions(quizId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (questions: ImportQuestion[]) =>
      unwrap<number>(await supabase.rpc('import_questions', { p_quiz_id: quizId, p_questions: questions })),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'questions', quizId] }),
  })
}

// ---- Users ----------------------------------------------------------------------

export function useProfiles() {
  return useQuery({
    queryKey: ['admin', 'profiles'],
    queryFn: async () =>
      unwrap<Profile[]>(
        await supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(1000),
      ),
  })
}

export function useSetUserRole() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: UserRole }) => {
      const { error } = await supabase.rpc('set_user_role', { p_user_id: userId, p_role: role })
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'profiles'] }),
  })
}

export type { Chapter }

export async function removeCourseFile(path: string) {
  await supabase.storage.from(STORAGE_BUCKET).remove([path])
}
