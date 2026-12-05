import { Link } from 'react-router'
import { useI18n } from '../lib/i18n'
import type { Course } from '../lib/types'
import { Badge, Icon } from './ui'

const accents: Record<string, string> = {
  indigo: 'from-indigo-500 to-indigo-700',
  purple: 'from-purple-500 to-purple-700',
  violet: 'from-violet-500 to-violet-700',
  blue: 'from-blue-500 to-indigo-600',
  fuchsia: 'from-fuchsia-500 to-purple-600',
  sky: 'from-sky-500 to-indigo-500',
}

export function CourseCard({ course, yearName, heading: Heading = 'h3' }: { course: Course; yearName?: string; heading?: 'h2' | 'h3' }) {
  const { t, pick } = useI18n()
  return (
    <Link
      to={`/courses/${course.id}`}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
    >
      <div className={`flex h-20 items-end bg-gradient-to-br p-4 ${accents[course.color] ?? accents.indigo}`}>
        <span className="rounded-lg bg-slate-950/70 px-2 py-0.5 font-mono text-sm font-semibold text-white" dir="ltr">
          {course.code}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <Heading className="font-semibold text-slate-900 group-hover:text-indigo-700 dark:text-white dark:group-hover:text-indigo-300">
          {pick(course, 'title')}
        </Heading>
        <p className="line-clamp-2 text-sm text-slate-600 dark:text-slate-400">{pick(course, 'description')}</p>
        <div className="mt-auto flex flex-wrap items-center gap-2 pt-2">
          {yearName && <Badge tone="indigo">{yearName}</Badge>}
          <Badge tone="purple">
            {course.semester === 3 ? t('courses.summerSemester') : t('courses.semesterN', { n: course.semester })}
          </Badge>
          {course.is_demo && <Badge tone="amber">{t('common.demo')}</Badge>}
          {!course.is_published && <Badge tone="slate">{t('common.draft')}</Badge>}
          <Icon name="chevron" directional className="ms-auto size-4 text-slate-400" />
        </div>
      </div>
    </Link>
  )
}
