import type { Session, User } from '@supabase/supabase-js'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { unwrap } from './errors'
import { useI18n } from './i18n'
import { supabase } from './supabase'
import type { Locale, Profile } from './types'

interface AuthValue {
  session: Session | null
  user: User | null
  profile: Profile | null
  profileError: Error | null
  retryProfile: () => void
  /** True until the initial session check finishes. */
  loading: boolean
  isAdmin: boolean
  signIn: (email: string, password: string) => Promise<void>
  signUp: (email: string, password: string, fullName: string, locale: Locale) => Promise<{ needsConfirmation: boolean }>
  signOut: () => Promise<void>
  sendPasswordReset: (email: string) => Promise<void>
  updatePassword: (password: string) => Promise<void>
}

export const profileKey = (userId: string | null) => ['me', 'profile', userId] as const

const AuthContext = createContext<AuthValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [sessionLoading, setSessionLoading] = useState(true)
  const queryClient = useQueryClient()
  const { setLocale } = useI18n()

  useEffect(() => {
    let active = true
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (active) setSession(data.session)
      })
      .finally(() => {
        if (active) setSessionLoading(false)
      })
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next)
      if (event === 'SIGNED_OUT' || event === 'SIGNED_IN') {
        // Private data belongs to a specific user: drop cached queries on account change.
        queryClient.removeQueries({ predicate: (q) => q.queryKey[0] === 'me' })
      }
    })
    return () => {
      active = false
      data.subscription.unsubscribe()
    }
  }, [queryClient])

  const userId = session?.user.id ?? null
  const { data: profile, error: profileError, isPending: profilePending, refetch } = useQuery({
    queryKey: profileKey(userId),
    enabled: !!userId,
    staleTime: 5 * 60_000,
    queryFn: async () =>
      unwrap(await supabase.from('profiles').select('*').eq('id', userId!).single()),
  })

  const preferredLocale = profile?.preferred_locale
  useEffect(() => {
    if (userId && (preferredLocale === 'ar' || preferredLocale === 'en')) {
      setLocale(preferredLocale)
    }
  }, [userId, preferredLocale, setLocale])

  const value = useMemo<AuthValue>(() => {
    return {
      session,
      user: session?.user ?? null,
      profile: profile ?? null,
      profileError,
      retryProfile: () => void refetch(),
      loading: sessionLoading || (!!userId && profilePending),
      isAdmin: profile?.role === 'admin',
      async signIn(email, password) {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
      },
      async signUp(email, password, fullName, locale) {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: fullName, locale },
            emailRedirectTo: `${window.location.origin}/login`,
          },
        })
        if (error) throw error
        return { needsConfirmation: !data.session }
      },
      async signOut() {
        await supabase.auth.signOut()
        queryClient.removeQueries({ predicate: (q) => q.queryKey[0] === 'me' })
      },
      async sendPasswordReset(email) {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        })
        if (error) throw error
      },
      async updatePassword(password) {
        const { error } = await supabase.auth.updateUser({ password })
        if (error) throw error
      },
    }
  }, [session, sessionLoading, userId, profile, profileError, profilePending, refetch, queryClient])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
