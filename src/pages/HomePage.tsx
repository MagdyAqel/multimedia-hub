import { useCourses, useYears } from '../api/catalog'
import { CourseCard } from '../components/CourseCard'
import { ButtonLink, EmptyState, ErrorState, Icon, LoadingState, type IconName } from '../components/ui'
import { useAuth } from '../lib/auth'
import { useI18n, type TranslationKey } from '../lib/i18n'

const FEATURES: { icon: IconName; title: TranslationKey; body: TranslationKey }[] = [
  { icon: 'book', title: 'home.feature.resources', body: 'home.feature.resourcesBody' },
  { icon: 'quiz', title: 'home.feature.quizzes', body: 'home.feature.quizzesBody' },
  { icon: 'chart', title: 'home.feature.progress', body: 'home.feature.progressBody' },
]

export default function HomePage() {
  const { t, pick } = useI18n()
  const { user } = useAuth()
  const courses = useCourses()
  const years = useYears()
  const yearName = (id: number) => {
    const y = years.data?.find((x) => x.id === id)
    return y ? pick(y, 'name') : undefined
  }

  return (
    <div className="space-y-14">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-indigo-700 to-purple-700 px-6 py-14 text-white shadow-lg sm:px-12">
        <div className="max-w-2xl space-y-5">
          <p className="text-sm font-medium text-indigo-100">{t('app.nameAlt')}</p>
          <h1 className="text-3xl font-bold leading-tight sm:text-4xl">{t('home.heroTitle')}</h1>
          <p className="text-lg text-indigo-100">{t('home.heroBody')}</p>
          <div className="flex flex-wrap gap-3 pt-2">
            <ButtonLink to="/courses" size="lg" variant="secondary" className="!border-white !bg-white !text-indigo-700 hover:!bg-indigo-50">
              {t('home.browse')}
              <Icon name="chevron" directional className="size-4" />
            </ButtonLink>
            {!user && (
              <ButtonLink to="/signup" size="lg" variant="ghost" className="!text-white ring-1 ring-white/60 hover:!bg-white/10">
                {t('home.getStarted')}
              </ButtonLink>
            )}
          </div>
        </div>
        <div aria-hidden="true" className="pointer-events-none absolute -end-16 -top-16 size-72 rounded-full bg-white/10" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 end-24 size-56 rounded-full bg-purple-400/20" />
      </section>

      <section aria-labelledby="features" className="grid gap-4 sm:grid-cols-3">
        <h2 id="features" className="sr-only">
          {t('app.tagline')}
        </h2>
        {FEATURES.map((f) => (
          <div key={f.title} className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <span className="mb-3 inline-flex rounded-xl bg-purple-50 p-2.5 text-purple-700 dark:bg-purple-950 dark:text-purple-300">
              <Icon name={f.icon} />
            </span>
            <h3 className="font-semibold">{t(f.title)}</h3>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{t(f.body)}</p>
          </div>
        ))}
      </section>

      <section aria-labelledby="featured">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="featured" className="text-xl font-bold">
            {t('home.latest')}
          </h2>
          <ButtonLink to="/courses" variant="ghost" size="sm">
            {t('nav.courses')}
            <Icon name="chevron" directional className="size-4" />
          </ButtonLink>
        </div>
        {courses.isPending ? (
          <LoadingState rows={2} />
        ) : courses.isError ? (
          <ErrorState error={courses.error} onRetry={() => void courses.refetch()} />
        ) : courses.data.length === 0 ? (
          <EmptyState title={t('courses.empty')} />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {courses.data.slice(0, 6).map((c) => (
              <CourseCard key={c.id} course={c} yearName={yearName(c.year_id)} />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
