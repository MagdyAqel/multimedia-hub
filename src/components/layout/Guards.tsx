import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { useAuth } from '../../lib/auth'
import { useI18n } from '../../lib/i18n'
import { EmptyState, LoadingState } from '../ui'

/** Redirects anonymous visitors to the sign-in page (UI only; data is protected by RLS). */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <LoadingState rows={2} />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  return <>{children}</>
}

export function RequireAdmin({ children }: { children: ReactNode }) {
  const { isAdmin, loading, user } = useAuth()
  const { t } = useI18n()
  const location = useLocation()
  if (loading) return <LoadingState rows={2} />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (!isAdmin) return <EmptyState icon="shield" title={t('auth.adminOnly')} />
  return <>{children}</>
}
