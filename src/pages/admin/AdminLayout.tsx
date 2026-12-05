import { NavLink, Outlet } from 'react-router'
import { Icon, type IconName } from '../../components/ui'
import { useI18n, type TranslationKey } from '../../lib/i18n'

const LINKS: { to: string; label: TranslationKey; icon: IconName }[] = [
  { to: '/admin/courses', label: 'admin.courses', icon: 'book' },
  { to: '/admin/quizzes', label: 'admin.quizzes', icon: 'quiz' },
  { to: '/admin/users', label: 'admin.users', icon: 'users' },
]

export default function AdminLayout() {
  const { t } = useI18n()
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <Icon name="shield" className="text-purple-600" />
          {t('admin.title')}
        </h1>
        <nav aria-label={t('admin.title')} className="ms-auto flex gap-1 rounded-xl bg-white p-1 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
          {LINKS.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              className={({ isActive }) =>
                `inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium ${
                  isActive ? 'bg-indigo-600 text-white dark:bg-indigo-500 dark:text-slate-950' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`
              }
            >
              <Icon name={l.icon} className="size-4" />
              {t(l.label)}
            </NavLink>
          ))}
        </nav>
      </div>
      <Outlet />
    </div>
  )
}
