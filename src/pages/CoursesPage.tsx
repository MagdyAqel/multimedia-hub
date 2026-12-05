import { useSearchParams } from 'react-router'
import { useCourses, useYears } from '../api/catalog'
import { CourseCard } from '../components/CourseCard'
import { EmptyState, ErrorState, LoadingState, PageHeader } from '../components/ui'
import { useI18n } from '../lib/i18n'

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`rounded-full px-4 py-1.5 text-sm font-medium ring-1 transition-colors ${
        active
          ? 'bg-indigo-600 text-white ring-indigo-600 dark:bg-indigo-400 dark:text-slate-950'
          : 'bg-white text-slate-700 ring-slate-300 hover:bg-indigo-50 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700 dark:hover:bg-slate-800'
      }`}
    >
      {children}
    </button>
  )
}

export default function CoursesPage() {
  const { t, pick } = useI18n()
  const [params, setParams] = useSearchParams()
  const year = Number(params.get('year')) || null
  const semester = Number(params.get('semester')) || null
  const years = useYears()
  const courses = useCourses({ year, semester })

  const setFilter = (key: 'year' | 'semester', value: number | null) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, String(value))
    else next.delete(key)
    setParams(next, { replace: true })
  }

  return (
    <div>
      <PageHeader title={t('courses.title')} subtitle={t('courses.subtitle')} />
      <div className="mb-6 space-y-4">
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-slate-600 dark:text-slate-400">{t('courses.year')}</legend>
          <div className="flex flex-wrap gap-2">
            <Chip active={!year} onClick={() => setFilter('year', null)}>
              {t('common.all')}
            </Chip>
            {years.data?.map((y) => (
              <Chip key={y.id} active={year === y.id} onClick={() => setFilter('year', y.id)}>
                {pick(y, 'name')}
              </Chip>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-slate-600 dark:text-slate-400">{t('courses.semester')}</legend>
          <div className="flex flex-wrap gap-2">
            <Chip active={!semester} onClick={() => setFilter('semester', null)}>
              {t('common.all')}
            </Chip>
            {[1, 2, 3].map((s) => (
              <Chip key={s} active={semester === s} onClick={() => setFilter('semester', s)}>
                {s === 3 ? t('courses.summerSemester') : t('courses.semesterN', { n: s })}
              </Chip>
            ))}
          </div>
        </fieldset>
      </div>

      <div aria-live="polite" aria-busy={courses.isFetching}>
        {courses.isPending ? (
          <LoadingState rows={3} />
        ) : courses.isError ? (
          <ErrorState error={courses.error} onRetry={() => void courses.refetch()} />
        ) : courses.data.length === 0 ? (
          <EmptyState title={t('courses.empty')} />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {courses.data.map((c) => {
              const y = years.data?.find((x) => x.id === c.year_id)
              return (
                <li key={c.id}>
                  <CourseCard heading="h2" course={c} yearName={y ? pick(y, 'name') : undefined} />
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}
