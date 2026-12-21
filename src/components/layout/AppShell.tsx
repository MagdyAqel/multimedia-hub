import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { useAuth } from '../../lib/auth'
import { useI18n, type TranslationKey } from '../../lib/i18n'
import { ButtonLink, Icon, type IconName } from '../ui'
import { LanguageToggle, ThemeToggle } from './Toggles'

interface NavItem {
  to: string
  label: TranslationKey
  icon: IconName
  auth?: boolean
  admin?: boolean
}

const NAV: NavItem[] = [
  { to: '/courses', label: 'nav.courses', icon: 'book' },
  { to: '/search', label: 'nav.search', icon: 'search' },
  { to: '/dashboard', label: 'nav.dashboard', icon: 'chart', auth: true },
  { to: '/study', label: 'study.title', icon: 'clock', auth: true },
  { to: '/bookmarks', label: 'nav.bookmarks', icon: 'bookmark', auth: true },
  { to: '/mistakes', label: 'nav.mistakes', icon: 'target', auth: true },
  { to: '/admin', label: 'nav.admin', icon: 'shield', admin: true },
]

const YEAR = new Date().getFullYear()

export function Logo() {
  const { t } = useI18n()
  return (
    <Link to="/" className="flex items-center gap-2.5 rounded-xl">
      <span className="sr-only">{t('nav.home')}</span>
      <img src="/favicon.svg" alt="" width={36} height={36} className="size-9" />
      <span className="hidden flex-col leading-tight min-[360px]:flex">
        <span className="font-bold text-slate-900 dark:text-white">{t('app.name')}</span>
        <span className="text-xs text-slate-500 dark:text-slate-400">{t('app.nameAlt')}</span>
      </span>
    </Link>
  )
}

export function AppShell({ portal = 'student' }: { portal?: 'student' | 'admin' }) {
  const { t } = useI18n()
  const { user, isAdmin, signOut } = useAuth()
  const location = useLocation()
  // The mobile menu is "open for a path": navigating anywhere closes it.
  const [openPath, setOpenPath] = useState<string | null>(null)
  const open = openPath === location.pathname
  const setOpen = (fn: (o: boolean) => boolean) => setOpenPath(fn(open) ? location.pathname : null)

  const [studentNavCollapsed, setStudentNavCollapsed] = useState(false)
  const studentSidebar = portal === 'student' && !!user
  const items = portal === 'admin' ? [] : NAV.filter((n) => (!n.auth || user) && (!n.admin || isAdmin))
  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
      isActive
        ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300'
        : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
    }`

  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-indigo-600 focus:px-4 focus:py-2 focus:text-white"
      >
        {t('app.skipToContent')}
      </a>
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-950/90">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-4 sm:gap-4 sm:px-6">
          <Logo />
          {!studentSidebar && items.length > 0 && <nav aria-label={t('nav.mainNavigation')} className="ms-4 hidden flex-1 items-center gap-1 lg:flex">
            {items.map((n) => (
              <NavLink key={n.to} to={n.to} className={linkClass}>
                <Icon name={n.icon} className="size-4" />
                {t(n.label)}
              </NavLink>
            ))}
          </nav>}
          <div className="ms-auto flex items-center gap-1">
            <LanguageToggle />
            <ThemeToggle />
            <div className="hidden items-center gap-2 lg:flex">
              {user ? (
                <>
                  <NavLink to="/profile" className={linkClass}>{t('nav.account')}</NavLink>
                  <button
                    type="button"
                    onClick={() => void signOut()}
                    className="inline-flex h-10 items-center gap-2 rounded-xl px-3 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Icon name="logout" directional className="size-4" />
                    {t('nav.signOut')}
                  </button>
                </>
              ) : (
                <>
                  <ButtonLink to="/login" variant="ghost" size="sm">
                    {t('nav.signIn')}
                  </ButtonLink>
                  <ButtonLink to="/signup" size="sm">
                    {t('nav.signUp')}
                  </ButtonLink>
                </>
              )}
            </div>
            <button
              type="button"
              className="inline-flex size-10 items-center justify-center rounded-xl hover:bg-slate-100 lg:hidden dark:hover:bg-slate-800"
              aria-expanded={open}
              aria-controls="mobile-nav"
              aria-label={t('nav.menu')}
              onClick={() => setOpen((o) => !o)}
            >
              <Icon name={open ? 'x' : 'menu'} />
            </button>
          </div>
        </div>
        {open && (
          <nav
            id="mobile-nav"
            aria-label={t('nav.mainNavigation')}
            className="border-t border-slate-200 px-4 py-3 lg:hidden dark:border-slate-800"
          >
            <ul className="grid gap-1">
              {items.map((n) => (
                <li key={n.to}>
                  <NavLink to={n.to} className={linkClass}>
                    <Icon name={n.icon} className="size-4" />
                    {t(n.label)}
                  </NavLink>
                </li>
              ))}
              <li className="mt-2 flex gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                {user ? (
                  <>
                    <NavLink to="/profile" className={linkClass}>{t('nav.account')}</NavLink>
                    <button type="button" onClick={() => void signOut()} className={linkClass({ isActive: false })}>
                      <Icon name="logout" directional className="size-4" />
                      {t('nav.signOut')}
                    </button>
                  </>
                ) : (
                  <>
                    <ButtonLink to="/login" variant="secondary" size="sm">
                      {t('nav.signIn')}
                    </ButtonLink>
                    <ButtonLink to="/signup" size="sm">
                      {t('nav.signUp')}
                    </ButtonLink>
                  </>
                )}
              </li>
            </ul>
          </nav>
        )}
      </header>

      <main id="main" tabIndex={-1} className="mx-auto w-full min-w-0 max-w-7xl flex-1 px-4 py-8 focus:outline-none sm:px-6">
        <div className={studentSidebar ? 'grid min-w-0 gap-5 lg:grid-cols-[auto_minmax(0,1fr)]' : 'min-w-0'}>
          {studentSidebar && (
            <aside className={`hidden min-w-0 self-start rounded-2xl border border-slate-200 bg-white p-2 dark:border-slate-800 dark:bg-slate-900 lg:sticky lg:top-24 lg:block ${studentNavCollapsed ? 'w-16' : 'w-52'}`}>
              <button type="button" aria-expanded={!studentNavCollapsed} aria-controls="student-nav" aria-label={t('nav.toggleSidebar')}
                className="mb-2 rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800" onClick={() => setStudentNavCollapsed((value) => !value)}>
                <Icon name="menu" className="size-5" />
              </button>
              <nav id="student-nav" aria-label={t('nav.mainNavigation')} className="grid gap-1">
                {items.map((item) => (
                  <NavLink key={item.to} to={item.to} className={linkClass} title={studentNavCollapsed ? t(item.label) : undefined}>
                    <Icon name={item.icon} className="size-4" />
                    <span className={studentNavCollapsed ? 'sr-only' : undefined}>{t(item.label)}</span>
                  </NavLink>
                ))}
              </nav>
            </aside>
          )}
          <div className="min-w-0"><Outlet /></div>
        </div>
      </main>

      <footer className="border-t border-slate-200 py-6 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
        <p>
          © {YEAR} {t('app.name')} · {t('app.nameAlt')}
        </p>
        <div className="mt-2 flex justify-center gap-4">
          <Link className="hover:underline" to="/privacy">{t('legal.privacy')}</Link>
          <Link className="hover:underline" to="/terms">{t('legal.terms')}</Link>
        </div>
      </footer>
    </div>
  )
}
