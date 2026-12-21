import { useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router'
import { Icon, type IconName } from '../../components/ui'
import { useI18n, type TranslationKey } from '../../lib/i18n'

const LINKS: { to: string; label: TranslationKey; icon: IconName }[] = [
  { to: '/admin', label: 'admin.overview', icon: 'chart' },
  { to: '/admin/courses', label: 'admin.courses', icon: 'book' },
  { to: '/admin/quizzes', label: 'admin.quizzes', icon: 'quiz' },
  { to: '/admin/users', label: 'admin.users', icon: 'users' },
]

export default function AdminLayout() {
  const { t } = useI18n()
  const [collapsed, setCollapsed] = useState(false)
  return (
    <div className="grid min-w-0 gap-5 lg:grid-cols-[auto_minmax(0,1fr)]">
      <aside className={collapsed ? 'lg:w-16' : 'lg:w-52'}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h1 className={collapsed ? 'lg:sr-only text-xl font-bold' : 'text-xl font-bold'}>
          {t('admin.title')}
        </h1>
          <button type="button" className="hidden rounded-lg p-2 hover:bg-slate-200 dark:hover:bg-slate-800 lg:inline-flex"
            aria-expanded={!collapsed} aria-controls="admin-nav" aria-label={t('admin.toggleNavigation')}
            onClick={() => setCollapsed((value) => !value)}>
            <Icon name="menu" />
          </button>
        </div>
        <nav id="admin-nav" aria-label={t('admin.title')} className="flex flex-wrap gap-1 lg:flex-col rounded-xl bg-white p-1 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
          {LINKS.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.to === '/admin'}
              title={collapsed ? t(l.label) : undefined}
              className={({ isActive }) =>
                `inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium ${
                  isActive ? 'bg-indigo-600 text-white dark:bg-indigo-400 dark:text-slate-950' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`
              }
            >
              <Icon name={l.icon} className="size-4" />
              <span className={collapsed ? 'lg:sr-only' : undefined}>{t(l.label)}</span>
            </NavLink>
          ))}
          <Link to="/dashboard" title={collapsed ? t('admin.studentView') : undefined}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-indigo-700 hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-slate-800">
            <Icon name="eye" className="size-4" />
            <span className={collapsed ? 'lg:sr-only' : undefined}>{t('admin.studentView')}</span>
          </Link>
        </nav>
      </aside>
      <div className="min-w-0"><Outlet /></div>
    </div>
  )
}
