import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../lib/auth'
import type { Tables, TablesInsert, TablesUpdate } from '../lib/database.types'
import { unwrap } from '../lib/errors'
import { sanitizeFileName } from '../lib/format'
import type { ImportQuestion } from '../lib/questionImport'
import { STORAGE_BUCKET, supabase } from '../lib/supabase'
import type { Chapter, QuestionType, UserRole } from '../lib/types'
import { RESOURCE_COLUMNS } from './catalog'

type Table = 'courses' | 'chapters' | 'resources' | 'quizzes'
type ReorderableTable = 'chapters' | 'resources' | 'questions'

/** Invalidate every cached catalogue query after an admin change. */
function useInvalidateCatalog() {
  const qc = useQueryClient()
  return () =>
    Promise.all(
      [
        ...['courses', 'course', 'chapters', 'resources', 'quizzes', 'quiz', 'quiz-counts', 'admin'].map((k) =>
          qc.invalidateQueries({ queryKey: [k] }),
        ),
        qc.invalidateQueries({ queryKey: ['me', 'progress'] }),
      ],
    )
}

type AdminUpdate<T extends Table> = TablesUpdate<T> & { id: string }
type AdminWrite<T extends Table> = TablesInsert<T> | AdminUpdate<T>

function isAdminUpdate<T extends Table>(row: AdminWrite<T>): row is AdminUpdate<T> {
  return Boolean(row.id)
}

export function useUpsert<T extends Table>(table: T) {
  const invalidate = useInvalidateCatalog()
  const { user } = useAuth()
  return useMutation({
    mutationFn: async (row: AdminWrite<T>): Promise<Tables<T>> => {
      const target: Table = table
      const records = supabase.from(target)
      if (isAdminUpdate<T>(row)) {
        const changes: TablesUpdate<Table> = { ...row }
        delete changes.id
        return unwrap(await records.update<TablesUpdate<Table>>(changes).eq('id', row.id).select().single()) as Tables<T>
      }
      const insert = row as TablesInsert<T>
      const withOwner: TablesInsert<Table> = table === 'chapters' ? insert : { ...insert, created_by: user?.id }
      return unwrap(await records.insert<TablesInsert<Table>>(withOwner).select().single()) as Tables<T>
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
      unwrap(
        await supabase.from('resources').select(RESOURCE_COLUMNS).eq('course_id', courseId!).order('sort_order').order('created_at', { ascending: false }).order('id'),
      ),
  })
}

export function useAdminQuizzes() {
  return useQuery({
    queryKey: ['admin', 'quizzes'],
    queryFn: async () =>
      unwrap(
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
      unwrap(
        await supabase
          .from('questions')
          .select('*,question_options(id,label,is_correct,sort_order)')
          .eq('quiz_id', quizId!)
          .order('sort_order')
          .order('created_at')
          .order('id')
          .order('sort_order', { referencedTable: 'question_options' })
          .order('id', { referencedTable: 'question_options' }),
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

const QUESTION_MEDIA_BUCKET = 'question-media'
export const QUESTION_IMAGE_TYPES: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }
const QUESTION_IMAGE_MAX_BYTES = 5 * 1024 * 1024

export function useSaveQuestion(quizId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ draft, image }: { draft: QuestionDraft; image?: File | null }) => {
      if (image === undefined) {
        return unwrap(await supabase.rpc('admin_save_question', { p_quiz_id: quizId, p_question: { ...draft } }))
      }

      let path: string | null = null
      const bucket = supabase.storage.from(QUESTION_MEDIA_BUCKET)
      if (image) {
        const extension = QUESTION_IMAGE_TYPES[image.type]
        if (!extension || image.size > QUESTION_IMAGE_MAX_BYTES) throw new Error('INVALID_QUESTION_MEDIA')
        path = `${crypto.randomUUID()}.${extension}`
        const { error } = await bucket.upload(path, image, { contentType: image.type })
        if (error) throw error
      }
      const result = await supabase.rpc('admin_save_question_media', {
        p_quiz_id: quizId, p_question: { ...draft }, p_image_path: path ?? undefined,
      })
      // A rejected server transaction could not attach the new object.
      if (result.error && path && result.status >= 400 && result.status < 500) {
        await bucket.remove([path])
      }
      return unwrap(result)
    },
    onSuccess: () => Promise.all([
      qc.invalidateQueries({ queryKey: ['admin', 'questions', quizId] }),
      qc.invalidateQueries({ queryKey: ['admin', 'quiz-question-stats', quizId] }),
    ]),
  })
}

export function useDeleteQuestion(quizId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('questions').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => Promise.all([
      qc.invalidateQueries({ queryKey: ['admin', 'questions', quizId] }),
      qc.invalidateQueries({ queryKey: ['admin', 'quiz-question-stats', quizId] }),
    ]),
  })
}

export function useImportQuestions(quizId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (questions: ImportQuestion[]) =>
      unwrap(await supabase.rpc('import_questions', { p_quiz_id: quizId, p_questions: questions.map((question) => ({ ...question, options: question.options.map((option) => ({ ...option })) })) })),
    onSuccess: () => Promise.all([
      qc.invalidateQueries({ queryKey: ['admin', 'questions', quizId] }),
      qc.invalidateQueries({ queryKey: ['admin', 'quiz-question-stats', quizId] }),
    ]),
  })
}

// ---- Users ----------------------------------------------------------------------

export function useProfiles() {
  return useQuery({
    queryKey: ['admin', 'profiles'],
    queryFn: async () =>
      unwrap(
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

export function useQuizQuestionStats(quizId: string | undefined) {
  return useQuery({
    queryKey: ['admin', 'quiz-question-stats', quizId],
    enabled: !!quizId,
    queryFn: async () => unwrap(await supabase.rpc('admin_quiz_question_stats', { p_quiz_id: quizId! })),
  })
}

const ATTEMPT_PAGE_SIZE = 25

export function useQuizAttempts(quizId: string) {
  return useInfiniteQuery({
    queryKey: ['admin', 'quiz-attempts', quizId],
    initialPageParam: 0,
    queryFn: async ({ pageParam, signal }) =>
      unwrap(await supabase.from('quiz_attempts')
        .select('id,mode,started_at,submitted_at,score,max_score,profiles(full_name)')
        .eq('quiz_id', quizId)
        .order('started_at', { ascending: false })
        .order('id')
        .range(pageParam, pageParam + ATTEMPT_PAGE_SIZE - 1)
        .abortSignal(signal)),
    getNextPageParam: (last, _pages, offset) =>
      last.length === ATTEMPT_PAGE_SIZE ? offset + last.length : undefined,
  })
}

export function useMoveAdminItem(table: ReorderableTable) {
  const invalidate = useInvalidateCatalog()
  return useMutation({
    mutationFn: async ({ id, direction }: { id: string; direction: -1 | 1 }) => {
      const { error } = await supabase.rpc('admin_move_item', {
        p_table: table, p_id: id, p_direction: direction,
      })
      if (error) throw error
    },
    onSuccess: invalidate,
  })
}

export function useBulkPublish(table: Table) {
  const invalidate = useInvalidateCatalog()
  return useMutation({
    mutationFn: async ({ ids, isPublished }: { ids: string[]; isPublished: boolean }) => {
      if (ids.length === 0) return
      const { error } = await supabase.from(table).update({ is_published: isPublished }).in('id', ids)
      if (error) throw error
    },
    onSuccess: invalidate,
  })
}

export function useDuplicateQuiz() {
  const invalidate = useInvalidateCatalog()
  return useMutation({
    mutationFn: async (id: string) =>
      unwrap(await supabase.rpc('admin_duplicate_quiz', { p_quiz_id: id })),
    onSuccess: invalidate,
  })
}
