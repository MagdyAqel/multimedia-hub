import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Locale } from '../types'
import { ar } from './ar'
import { en, type TranslationKey } from './en'

export type { TranslationKey }
const dictionaries: Record<Locale, Record<TranslationKey, string>> = { ar, en }
const STORAGE_KEY = 'mmhub.locale'

export function translate(
  locale: Locale,
  key: TranslationKey,
  vars?: Record<string, string | number>,
): string {
  const template = dictionaries[locale][key] ?? en[key] ?? key
  if (!vars) return template
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in vars ? String(vars[name]) : match,
  )
}

interface I18nValue {
  locale: Locale
  dir: 'rtl' | 'ltr'
  setLocale: (locale: Locale) => void
  toggleLocale: () => void
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string
  /** Pick the localized variant of a bilingual field, e.g. pick(course, 'title'). */
  pick: <K extends string>(row: Record<`${K}_en` | `${K}_ar`, string>, field: K) => string
  formatDate: (value: string | Date) => string
  formatNumber: (value: number, options?: Intl.NumberFormatOptions) => string
}

const I18nContext = createContext<I18nValue | null>(null)

function initialLocale(): Locale {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'ar' || saved === 'en') return saved
  } catch {
    /* storage unavailable */
  }
  return 'ar'
}

export function I18nProvider({ children, defaultLocale }: { children: ReactNode; defaultLocale?: Locale }) {
  const [locale, setLocaleState] = useState<Locale>(() => defaultLocale ?? initialLocale())
  const dir = locale === 'ar' ? 'rtl' : 'ltr'

  useEffect(() => {
    document.documentElement.lang = locale
    document.documentElement.dir = dir
  }, [locale, dir])

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next)
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      /* ignore */
    }
  }, [])

  const value = useMemo<I18nValue>(() => {
    // Western digits are used in both languages for consistency in grades and codes.
    const intlLocale = locale === 'ar' ? 'ar-u-nu-latn' : 'en'
    const dateFmt = new Intl.DateTimeFormat(intlLocale, { dateStyle: 'medium' })
    return {
      locale,
      dir,
      setLocale,
      toggleLocale: () => setLocale(locale === 'ar' ? 'en' : 'ar'),
      t: (key, vars) => translate(locale, key, vars),
      pick: (row, field) => {
        const r = row as Record<string, string>
        return r[`${field}_${locale}`] || r[`${field}_${locale === 'ar' ? 'en' : 'ar'}`] || ''
      },
      formatDate: (v) => dateFmt.format(typeof v === 'string' ? new Date(v) : v),
      formatNumber: (n, options) => new Intl.NumberFormat(intlLocale, options).format(n),
    }
  }, [locale, dir, setLocale])

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useI18n must be used inside <I18nProvider>')
  return ctx
}
