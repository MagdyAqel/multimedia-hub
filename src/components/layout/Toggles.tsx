import { useI18n } from '../../lib/i18n'
import { useTheme } from '../../lib/theme'
import { Icon } from '../ui'

const btn =
  'inline-flex h-10 items-center gap-1.5 rounded-xl px-2.5 text-sm font-medium text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 dark:text-slate-200 dark:hover:bg-slate-800'

export function LanguageToggle() {
  const { t, toggleLocale, locale } = useI18n()
  return (
    <button type="button" className={btn} onClick={toggleLocale} aria-label={`${t('toggle.language')} — ${t('toggle.languageLabel')}`}>
      <Icon name="globe" />
      <span lang={locale === 'ar' ? 'en' : 'ar'}>{t('toggle.language')}</span>
    </button>
  )
}

export function ThemeToggle() {
  const { t } = useI18n()
  const { theme, toggleTheme } = useTheme()
  const label = theme === 'dark' ? t('toggle.themeLight') : t('toggle.themeDark')
  return (
    <button type="button" className={btn} onClick={toggleTheme} aria-label={label} title={label}>
      <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
    </button>
  )
}
