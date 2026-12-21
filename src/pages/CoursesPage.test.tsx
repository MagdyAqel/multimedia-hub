import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../test/render'
import type { Course } from '../lib/types'
import CoursesPage from './CoursesPage'

// The data layer is replaced with controllable stubs; this tests the page's UI states.
const coursesState = vi.hoisted(() => ({ current: {} as Record<string, unknown> }))
const useCourses = vi.hoisted(() => vi.fn())
vi.mock('../api/catalog', () => ({
  useYears: () => ({
    data: [
      { id: 1, name_en: 'First Year', name_ar: 'السنة الأولى' },
      { id: 2, name_en: 'Second Year', name_ar: 'السنة الثانية' },
    ],
  }),
  useCourses: (filters: unknown) => {
    useCourses(filters)
    return coursesState.current
  },
}))

const course: Course = {
  id: 'c1',
  code: 'MM101',
  title_en: 'Intro to Multimedia',
  title_ar: 'مقدمة في الوسائط',
  description_en: 'desc',
  description_ar: 'وصف',
  year_id: 1,
  semester: 1,
  color: 'indigo',
  is_published: true,
  is_demo: true,
  created_at: '',
  updated_at: '',
}

describe('CoursesPage', () => {
  beforeEach(() => useCourses.mockClear())

  it('shows a loading state', () => {
    coursesState.current = { isPending: true }
    renderWithProviders(<CoursesPage />)
    expect(screen.getByRole('status')).toBeInTheDocument()
  })

  it('shows an error state with retry', () => {
    coursesState.current = { isPending: false, isError: true, error: new Error('Failed to fetch'), refetch: vi.fn() }
    renderWithProviders(<CoursesPage />)
    expect(screen.getByRole('alert')).toHaveTextContent(/Network error/)
  })

  it('shows an empty state', () => {
    coursesState.current = { isPending: false, isError: false, data: [] }
    renderWithProviders(<CoursesPage />)
    expect(screen.getByText('No courses match these filters yet.')).toBeInTheDocument()
  })

  it('lists courses with a demo badge and filters by year', async () => {
    coursesState.current = { isPending: false, isError: false, data: [course] }
    renderWithProviders(<CoursesPage />)
    expect(screen.getByRole('link', { name: /Intro to Multimedia/ })).toHaveAttribute('href', '/courses/c1')
    expect(screen.getByText('Demo')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Second Year' }))
    expect(useCourses).toHaveBeenLastCalledWith({ year: 2, semester: null })
    expect(screen.getByRole('button', { name: 'Second Year' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('renders Arabic titles in Arabic mode', () => {
    coursesState.current = { isPending: false, isError: false, data: [course] }
    renderWithProviders(<CoursesPage />, { locale: 'ar' })
    expect(screen.getByText('مقدمة في الوسائط')).toBeInTheDocument()
    expect(document.documentElement.dir).toBe('rtl')
  })
})
