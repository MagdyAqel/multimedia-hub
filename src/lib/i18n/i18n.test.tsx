import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { I18nProvider, translate, useI18n } from '.'
import { ar } from './ar'
import { en } from './en'

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort()

describe('dictionaries', () => {
  it('Arabic and English define the same keys', () => {
    expect(Object.keys(ar).sort()).toEqual(Object.keys(en).sort())
  })
  it('every translation keeps the same placeholders', () => {
    for (const key of Object.keys(en) as (keyof typeof en)[]) {
      expect(placeholders(ar[key]), key).toEqual(placeholders(en[key]))
    }
  })
  it('no translation is empty', () => {
    for (const [k, v] of Object.entries(ar)) expect(v.trim(), k).not.toBe('')
  })
  it('interpolates variables', () => {
    expect(translate('en', 'quiz.question', { n: 2, total: 5 })).toBe('Question 2 of 5')
    expect(translate('ar', 'quiz.question', { n: 2, total: 5 })).toBe('السؤال 2 من 5')
  })
})

function Probe() {
  const { t, toggleLocale, pick } = useI18n()
  return (
    <div>
      <p>{t('nav.courses')}</p>
      <p>{pick({ title_en: 'Images', title_ar: 'الصور' }, 'title')}</p>
      <button onClick={toggleLocale}>toggle</button>
    </div>
  )
}

describe('I18nProvider', () => {
  it('defaults to Arabic RTL and switches to English LTR', async () => {
    render(
      <I18nProvider>
        <Probe />
      </I18nProvider>,
    )
    expect(document.documentElement.dir).toBe('rtl')
    expect(document.documentElement.lang).toBe('ar')
    expect(screen.getByText('المقررات')).toBeInTheDocument()
    expect(screen.getByText('الصور')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'toggle' }))
    expect(document.documentElement.dir).toBe('ltr')
    expect(document.documentElement.lang).toBe('en')
    expect(screen.getByText('Courses')).toBeInTheDocument()
    expect(screen.getByText('Images')).toBeInTheDocument()
    expect(localStorage.getItem('mmhub.locale')).toBe('en')
  })
})
