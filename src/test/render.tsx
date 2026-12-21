import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { I18nProvider } from '../lib/i18n'
import { ThemeProvider } from '../lib/theme'
import type { Locale } from '../lib/types'

export function renderWithProviders(ui: ReactNode, { locale = 'en' as Locale, route = '/' } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <ThemeProvider>
      <I18nProvider defaultLocale={locale}>
        <QueryClientProvider client={client}>
          <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
        </QueryClientProvider>
      </I18nProvider>
    </ThemeProvider>,
  )
}
