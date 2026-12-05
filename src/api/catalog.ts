import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { unwrap } from '../lib/errors'
import { buildIlikeOr } from '../lib/search'
import { STORAGE_BUCKET, supabase } from '../lib/supabase'
import type { Course, Resource, ResourceKind } from '../lib/types'

const LONG = 5 * 60_000

export const COURSE_COLUMNS =
  'id,code,title_en,title_ar,description_en,description_ar,year_id,semester,color,is_published,is_demo,created_at,updated_at'
export const RESOURCE_COLUMNS =
  'id,course_id,chapter_id,kind,title_en,title_ar,description,file_path,external_url,file_name,mime_type,file_size,exam_year,sort_order,is_published,created_at'

export function useYears() {
  return useQuery({
    queryKey: ['years'],
    staleTime: 60 * 60_000,
    queryFn: async () =>
      unwrap(await supabase.from('academic_years').select('*').order('id')),
  })
}

export interface CourseFilters {
  year?: number | null
  semester?: number | null
}

export function useCourses(filters: CourseFilters = {}) {
  return useQuery({
    queryKey: ['courses', filters],
    staleTime: LONG,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      let q = supabase.from('courses').select(COURSE_COLUMNS).order('year_id').order('semester').order('code')
      if (filters.year) q = q.eq('year_id', filters.year)
      if (filters.semester) q = q.eq('semester', filters.semester)
      return unwrap(await q)
    },
  })
}

export function useCourse(id: string | undefined) {
  return useQuery({
    queryKey: ['course', id],
    enabled: !!id,
    staleTime: LONG,
    queryFn: async () =>
      unwrap(await supabase.from('courses').select(COURSE_COLUMNS).eq('id', id!).maybeSingle()),
  })
}

export function useChapters(courseId: string | undefined) {
  return useQuery({
    queryKey: ['chapters', courseId],
    enabled: !!courseId,
    staleTime: LONG,
    queryFn: async () =>
      unwrap(
        await supabase.from('chapters').select('*').eq('course_id', courseId!).order('sort_order').order('created_at'),
      ),
  })
}

export interface ResourceFilters {
  courseId?: string
  kind?: ResourceKind | null
  search?: string
  limit?: number
}

export type ResourceWithCourse = Resource & {
  courses: Pick<Course, 'id' | 'code' | 'title_en' | 'title_ar'> | null
}

export function useResources(filters: ResourceFilters, enabled = true) {
  return useQuery({
    queryKey: ['resources', filters],
    enabled,
    staleTime: LONG,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      let q = supabase
        .from('resources')
        .select(`${RESOURCE_COLUMNS},courses(id,code,title_en,title_ar)`)
        .order('sort_order')
        .order('created_at', { ascending: false })
        .limit(filters.limit ?? 100)
      if (filters.courseId) q = q.eq('course_id', filters.courseId)
      if (filters.kind) q = q.eq('kind', filters.kind)
      const or = filters.search ? buildIlikeOr(filters.search, ['title_en', 'title_ar', 'description']) : null
      if (or) q = q.or(or)
      return unwrap(await q)
    },
  })
}

const RESOURCE_PAGE_SIZE = 24

type ResourcePageFilters = Omit<ResourceFilters, 'limit'> & {
  excludeKind?: ResourceKind
  bookmarkedBy?: string
}

export function useResourcePages(filters: ResourcePageFilters, enabled = true) {
  const { courseId, kind, search, excludeKind, bookmarkedBy } = filters
  const scope = bookmarkedBy ? 'bookmarks' : 'catalog'
  return useInfiniteQuery({
    queryKey: ['resources', 'pages', scope, filters],
    enabled,
    staleTime: LONG,
    initialPageParam: 0,
    queryFn: async ({ pageParam, signal }) => {
      const options = pageParam === 0 ? { count: 'exact' as const } : undefined
      const base = supabase.from('resources')
      let query = bookmarkedBy
        ? base.select(`${RESOURCE_COLUMNS},courses(id,code,title_en,title_ar),resource_bookmarks!inner(user_id)`, options)
          .eq('resource_bookmarks.user_id', bookmarkedBy)
        : base.select(`${RESOURCE_COLUMNS},courses(id,code,title_en,title_ar)`, options)
      if (courseId) query = query.eq('course_id', courseId)
      if (kind) query = query.eq('kind', kind)
      if (excludeKind) query = query.neq('kind', excludeKind)
      const searchFilter = search ? buildIlikeOr(search, ['title_en', 'title_ar', 'description']) : null
      if (searchFilter) query = query.or(searchFilter)
      const result = await query
        .order('sort_order')
        .order('created_at', { ascending: false })
        .order('id')
        .range(pageParam, pageParam + RESOURCE_PAGE_SIZE - 1)
        .abortSignal(signal)
      return { rows: unwrap(result), count: result.count }
    },
    getNextPageParam: (last, pages, offset) => {
      const next = offset + last.rows.length
      const total = pages[0]?.count
      return last.rows.length === RESOURCE_PAGE_SIZE && (total == null || next < total) ? next : undefined
    },
  })
}

export function useQuizzes(courseId: string | undefined) {
  return useQuery({
    queryKey: ['quizzes', courseId],
    enabled: !!courseId,
    staleTime: LONG,
    queryFn: async () =>
      unwrap(await supabase.from('quizzes').select('*').eq('course_id', courseId!).order('created_at')),
  })
}

export function useQuiz(id: string | undefined) {
  return useQuery({
    queryKey: ['quiz', id],
    enabled: !!id,
    staleTime: LONG,
    queryFn: async () => unwrap(await supabase.from('quizzes').select('*').eq('id', id!).maybeSingle()),
  })
}

export function useQuizQuestionCounts(quizIds: string[]) {
  return useQuery({
    queryKey: ['quiz-counts', [...quizIds].sort()],
    enabled: quizIds.length > 0,
    staleTime: LONG,
    queryFn: async () => {
      const rows = unwrap(
        await supabase.rpc('quiz_question_counts', { p_quiz_ids: quizIds }),
      )
      return Object.fromEntries(rows.map((r) => [r.quiz_id, r.question_count]))
    },
  })
}

/**
 * Resolve a URL for a resource file: public demo/external URLs as-is, Storage
 * files through a short-lived signed URL (requires sign-in; enforced by Storage RLS).
 */
export async function getResourceUrl(resource: Resource, opts: { download?: boolean } = {}): Promise<string> {
  if (resource.external_url) {
    return resource.external_url.startsWith('/')
      ? new URL(resource.external_url, window.location.origin).toString()
      : resource.external_url
  }
  if (!resource.file_path) throw new Error('Resource has no file')
  const { data, error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .createSignedUrl(resource.file_path, 60 * 30, opts.download ? { download: resource.file_name ?? true } : undefined)
  if (error) throw error
  return data.signedUrl
}
