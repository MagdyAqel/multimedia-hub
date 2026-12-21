import { useState } from 'react'
import { Link } from 'react-router'
import { useDelete, useUpsert } from '../../api/admin'
import { useCourses, useYears } from '../../api/catalog'
import { Badge, Button, Dialog, EmptyState, ErrorState, Icon, LoadingState } from '../../components/ui'
import { useI18n } from '../../lib/i18n'
import type { Course } from '../../lib/types'
import { PublicationActions, PublicationCheckbox, usePublicationSelection } from './EditorRowControls'
import { CourseForm } from './forms'

export default function AdminCoursesPage() {
  const { t, pick } = useI18n()
  const courses = useCourses()
  const years = useYears()
  const [editing, setEditing] = useState<Course | 'new' | null>(null)
  const del = useDelete('courses')
  const publish = useUpsert('courses')
  const selection = usePublicationSelection('courses', courses.data ?? [])

  return (
    <div>
      <div className="mb-4 flex justify-end">
        <Button onClick={() => setEditing('new')}>
          <Icon name="plus" className="size-4" />
          {t('admin.newCourse')}
        </Button>
      </div>
      <PublicationActions selection={selection} />
      {courses.isPending ? (
        <LoadingState rows={4} />
      ) : courses.isError ? (
        <ErrorState error={courses.error} onRetry={() => void courses.refetch()} />
      ) : courses.data.length === 0 ? (
        <EmptyState title={t('admin.noCourses')} />
      ) : (
        <div className="relative overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600 dark:bg-slate-800/50 dark:text-slate-300">
              <tr>
                <th scope="col" className="px-4 py-3"><span className="sr-only">{t('admin.select')}</span></th>
                <th scope="col" className="px-4 py-3 text-start font-medium">{t('admin.code')}</th>
                <th scope="col" className="px-4 py-3 text-start font-medium">{t('admin.titleAr')} / {t('admin.titleEn')}</th>
                <th scope="col" className="px-4 py-3 text-start font-medium">{t('courses.year')}</th>
                <th scope="col" className="px-4 py-3 text-start font-medium">{t('admin.published')}</th>
                <th scope="col" className="px-4 py-3"><span className="sr-only">{t('admin.manage')}</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {courses.data.map((c) => {
                const y = years.data?.find((x) => x.id === c.year_id)
                return (
                  <tr key={c.id}>
                    <td className="px-4 py-3"><PublicationCheckbox selection={selection} id={c.id} label={pick(c, 'title')} /></td>
                    <td className="px-4 py-3 font-mono" dir="ltr">{c.code}</td>
                    <td className="px-4 py-3">
                      <Link to={`/admin/courses/${c.id}`} className="font-medium hover:underline">
                        {pick(c, 'title')}
                      </Link>
                      {c.is_demo && <span className="ms-2"><Badge tone="amber">{t('common.demo')}</Badge></span>}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-400">
                      {y ? pick(y, 'name') : c.year_id} · {c.semester === 3 ? t('courses.summerSemester') : t('courses.semesterN', { n: c.semester })}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => publish.mutate({ id: c.id, is_published: !c.is_published })}
                        aria-label={`${t(c.is_published ? 'common.published' : 'common.draft')} · ${c.is_published ? t('admin.unpublish') : t('admin.publish')}: ${pick(c, 'title')}`}
                      >
                        <Badge tone={c.is_published ? 'green' : 'slate'}>{c.is_published ? t('common.published') : t('common.draft')}</Badge>
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <Link to={`/admin/courses/${c.id}`} className="rounded-lg px-2 py-1 font-medium text-indigo-700 hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-slate-800">
                          {t('admin.manage')}
                        </Link>
                        <Button variant="ghost" size="sm" onClick={() => setEditing(c)} aria-label={`${t('common.edit')}: ${pick(c, 'title')}`}>
                          <Icon name="edit" className="size-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={`${t('common.delete')}: ${pick(c, 'title')}`}
                          onClick={() => {
                            if (window.confirm(t('common.confirmDelete', { name: pick(c, 'title') }))) del.mutate(c.id)
                          }}
                        >
                          <Icon name="trash" className="size-4 text-rose-600" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      <Dialog open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? t('admin.newCourse') : t('admin.editCourse')} size="lg">
        {editing !== null && <CourseForm course={editing === 'new' ? undefined : editing} onDone={() => setEditing(null)} />}
      </Dialog>
    </div>
  )
}
