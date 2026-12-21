import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { Button, Card, Field, InlineAlert, Input } from '../components/ui'
import { useAuth } from '../lib/auth'
import { describeError } from '../lib/errors'
import { useI18n } from '../lib/i18n'

function AuthCard({ title, children, footer }: { title: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="mx-auto max-w-md py-4 sm:py-8">
      <Card className="border-t-4 border-t-indigo-500 p-5 sm:p-8 dark:border-t-indigo-400">
        <img src="/favicon.svg" alt="" width={44} height={44} className="mb-4 size-11" />
        <h1 className="mb-6 text-2xl font-bold">{title}</h1>
        {children}
      </Card>
      {footer && <p className="mt-4 text-center text-sm text-slate-600 dark:text-slate-400">{footer}</p>}
    </div>
  )
}

const linkCls = 'font-medium text-indigo-700 underline-offset-2 hover:underline dark:text-indigo-300'

export function LoginPage() {
  const { t } = useI18n()
  const { signIn, user, isAdmin, loading } = useAuth()
  const location = useLocation()
  const requestedPath = (location.state as { from?: string } | null)?.from
  const from = typeof requestedPath === 'string' && requestedPath.startsWith('/') && !/^\/[/\\]/.test(requestedPath) ? requestedPath : undefined
  const adminDestination = from && /^\/admin(?:[/?#]|$)/.test(from) ? from : undefined
  const destination = isAdmin ? adminDestination ?? '/admin' : adminDestination ? '/dashboard' : from ?? '/dashboard'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (user && !loading) return <Navigate to={destination} replace />

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await signIn(email.trim(), password)
    } catch (err) {
      setError(describeError(err, t))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthCard
      title={t('auth.signInTitle')}
      footer={
        <>
          {t('auth.noAccount')}{' '}
          <Link to="/signup" className={linkCls}>
            {t('nav.signUp')}
          </Link>
        </>
      }
    >
      {(location.state as { from?: string } | null)?.from && (
        <div className="mb-4">
          <InlineAlert tone="info">{t('auth.required')}</InlineAlert>
        </div>
      )}
      <form onSubmit={onSubmit} className="space-y-4" noValidate={false}>
        <Field label={t('auth.email')}>
          {(p) => <Input {...p} type="email" autoComplete="email" required dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} />}
        </Field>
        <Field label={t('auth.password')}>
          {(p) => (
            <Input {...p} type="password" autoComplete="current-password" required dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} />
          )}
        </Field>
        {error && <InlineAlert>{error}</InlineAlert>}
        <Button type="submit" className="w-full" loading={busy}>
          {t('auth.submitSignIn')}
        </Button>
        <p className="text-center text-sm">
          <Link to="/forgot-password" className={linkCls}>
            {t('auth.forgot')}
          </Link>
        </p>
      </form>
    </AuthCard>
  )
}

export function SignupPage() {
  const { t, locale } = useI18n()
  const { signUp, user } = useAuth()
  const navigate = useNavigate()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)

  if (user) return <Navigate to="/dashboard" replace />

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (password.length < 8) {
      setError(t('auth.passwordHint'))
      return
    }
    setBusy(true)
    setError(null)
    try {
      const { needsConfirmation } = await signUp(email.trim(), password, fullName.trim(), locale)
      if (needsConfirmation) setDone(true)
      else navigate('/dashboard', { replace: true })
    } catch (err) {
      setError(describeError(err, t))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthCard
      title={t('auth.signUpTitle')}
      footer={
        <>
          {t('auth.haveAccount')}{' '}
          <Link to="/login" className={linkCls}>
            {t('nav.signIn')}
          </Link>
        </>
      }
    >
      {done ? (
        <InlineAlert tone="success">{t('auth.checkEmail')}</InlineAlert>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          <Field label={t('auth.fullName')}>
            {(p) => <Input {...p} autoComplete="name" required maxLength={120} value={fullName} onChange={(e) => setFullName(e.target.value)} />}
          </Field>
          <Field label={t('auth.email')}>
            {(p) => <Input {...p} type="email" autoComplete="email" required dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} />}
          </Field>
          <Field label={t('auth.password')} hint={t('auth.passwordHint')}>
            {(p) => (
              <Input {...p} type="password" autoComplete="new-password" required minLength={8} dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} />
            )}
          </Field>
          {error && <InlineAlert>{error}</InlineAlert>}
          <Button type="submit" className="w-full" loading={busy}>
            {t('auth.submitSignUp')}
          </Button>
        </form>
      )}
    </AuthCard>
  )
}

export function ForgotPasswordPage() {
  const { t } = useI18n()
  const { sendPasswordReset } = useAuth()
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await sendPasswordReset(email.trim())
      setSent(true)
    } catch (err) {
      setError(describeError(err, t))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthCard title={t('auth.resetTitle')}>
      {sent ? (
        <InlineAlert tone="success">{t('auth.resetSent')}</InlineAlert>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          <Field label={t('auth.email')}>
            {(p) => <Input {...p} type="email" autoComplete="email" required dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} />}
          </Field>
          {error && <InlineAlert>{error}</InlineAlert>}
          <Button type="submit" className="w-full" loading={busy}>
            {t('auth.sendReset')}
          </Button>
        </form>
      )}
    </AuthCard>
  )
}

export function ResetPasswordPage() {
  const { t } = useI18n()
  const { updatePassword, user, loading } = useAuth()
  const [password, setPassword] = useState('')
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (password.length < 8) {
      setError(t('auth.passwordHint'))
      return
    }
    setBusy(true)
    setError(null)
    try {
      await updatePassword(password)
      setDone(true)
    } catch (err) {
      setError(describeError(err, t))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthCard title={t('auth.resetTitle')}>
      {done ? (
        <InlineAlert tone="success">{t('auth.passwordUpdated')}</InlineAlert>
      ) : !loading && !user ? (
        <InlineAlert tone="info">{t('auth.required')}</InlineAlert>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          <Field label={t('auth.newPassword')} hint={t('auth.passwordHint')}>
            {(p) => (
              <Input {...p} type="password" autoComplete="new-password" required minLength={8} dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} />
            )}
          </Field>
          {error && <InlineAlert>{error}</InlineAlert>}
          <Button type="submit" className="w-full" loading={busy}>
            {t('auth.updatePassword')}
          </Button>
        </form>
      )}
    </AuthCard>
  )
}
