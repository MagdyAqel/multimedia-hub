import { Link } from 'react-router'
import { useI18n } from '../lib/i18n'
import type { Course } from '../lib/types'
import { Badge, Icon } from './ui'

const accents: Record<string, string> = {
  indigo: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300',
  purple: 'bg-purple-50 text-purple-700 dark:bg-purple-950 dark:text-purple-300',
  violet: 'bg-violet-50 text-violet-700 dark:bg-violet-950 dark:text-violet-300',
  blue: 'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
  fuchsia: 'bg-fuchsia-50 text-fuchsia-700 dark:bg-fuchsia-950 dark:text-fuchsia-300',
  sky: 'bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300',
}

export function CourseCard({ course, yearName, heading: Heading = 'h3' }: { course: Course; yearName?: string; heading?: 'h2' | 'h3' }) {
  const { t, pick } = useI18n()
  return (
    <Link
      to={`/courses/${course.id}`}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
    >
      <div className={`flex items-center gap-3 p-4 ${accents[course.color] ?? accents.indigo}`}>
        <Icon name="book" className="size-5" />
        <span className="font-mono text-sm font-semibold" dir="ltr">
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
