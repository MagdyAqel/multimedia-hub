import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Button, Card, Checkbox, EmptyState, ErrorState, Field, InlineAlert, Input, LoadingState, PageHeader, Select } from '../components/ui'
import { profileKey, useAuth } from '../lib/auth'
import { describeError, errorMessage, unwrap } from '../lib/errors'
import { useI18n } from '../lib/i18n'
import { supabase } from '../lib/supabase'
import type { Locale, Profile } from '../lib/types'

const avatars = ['reader', 'maker', 'explorer'] as const
const backgrounds = { iris: 'bg-indigo-200', sea: 'bg-teal-200', sand: 'bg-amber-200' }

function IdentityAvatar({ avatar, background }: { avatar: string; background: keyof typeof backgrounds }) {
  const hairstyle = avatar === 'reader' ? 'rounded-t-[70%] bg-indigo-950' :
    avatar === 'maker' ? '-rotate-12 rounded-t-full bg-amber-900' : 'rounded-tl-full rounded-tr-lg bg-teal-950'

  return (
    <span aria-hidden="true" className={`relative block size-12 overflow-hidden rounded-full ${backgrounds[background]}`}>
      <span className="absolute inset-x-2 -bottom-3 h-7 rounded-full bg-indigo-800" />
      <span className="absolute inset-x-3 top-2 h-7 rounded-full bg-orange-100">
        <span className={`absolute inset-x-0 -top-0.5 h-2.5 ${hairstyle}`} />
        <span className="absolute start-1.5 top-3.5 size-1 rounded-full bg-slate-950" />
        <span className="absolute end-1.5 top-3.5 size-1 rounded-full bg-slate-950" />
        <span className="absolute inset-x-2.5 top-4.5 h-1.5 rounded-b-full border-b border-orange-900" />
      </span>
    </span>
  )
}

type Identity = import('../lib/database.types').Database['public']['Tables']['profile_identity']['Row']

interface ProfileFormProps {
  email: string | undefined
  profile: Profile
  identity: Identity | null
}

function ProfileForm({ email, profile, identity }: ProfileFormProps) {
  const { t, setLocale } = useI18n()
  const queryClient = useQueryClient()
  const [fullName, setFullName] = useState(profile.full_name ?? '')
  const [language, setLanguage] = useState<Locale>(profile.preferred_locale === 'en' ? 'en' : 'ar')
  const [username, setUsername] = useState(identity?.username ?? '')
  const [avatar, setAvatar] = useState(identity?.avatar ?? 'reader')
  const [background, setBackground] = useState<keyof typeof backgrounds>(
    identity?.background === 'sea' || identity?.background === 'sand' ? identity.background : 'iris',
  )
  const [discoverable, setDiscoverable] = useState(identity?.discoverable ?? false)
  const [acceptInvites, setAcceptInvites] = useState(identity?.accept_invites ?? false)
  const save = useMutation({
    mutationFn: async () => unwrap(await supabase.rpc('save_profile_identity', {
      p_name: fullName.trim(), p_locale: language, p_username: username,
      p_avatar: avatar, p_background: background,
      p_discoverable: discoverable, p_accept_invites: acceptInvites,
    })),
    onSuccess: (updated) => {
      if (!queryClient.getQueryData(profileKey(profile.id))) return
      queryClient.setQueryData(profileKey(profile.id), updated)
      void queryClient.invalidateQueries({ queryKey: ['me', 'identity', profile.id] })
      if (updated.preferred_locale === 'ar' || updated.preferred_locale === 'en') {
        setLocale(updated.preferred_locale)
      }
    },
  })

  function submit(event: FormEvent) {
    event.preventDefault()
    save.mutate()
  }

  return (
    <Card className="max-w-xl p-6">
      <form onSubmit={submit} className="space-y-4">
        <Field label={t('auth.email')}>
          {(props) => <Input {...props} value={email ?? ''} type="email" dir="ltr" readOnly />}
        </Field>
        <Field label={t('auth.fullName')}>
          {(props) => <Input {...props} value={fullName} autoComplete="name" disabled={save.isPending} onChange={(event) => {
            save.reset()
            setFullName(event.target.value)
          }} />}
        </Field>
        <Field label={t('profile.language')}>
          {(props) => <Select {...props} value={language} disabled={save.isPending} onChange={(event) => {
            save.reset()
            setLanguage(event.target.value === 'en' ? 'en' : 'ar')
          }}>
            <option value="ar">{t('profile.arabic')}</option>
            <option value="en">{t('profile.english')}</option>
          </Select>}
        </Field>
        <details open className="space-y-4 border-t border-slate-200 pt-4 dark:border-slate-800">
          <summary className="cursor-pointer font-semibold">{t('profile.identity')}</summary>
          <fieldset className="flex flex-wrap gap-3" disabled={save.isPending}>
            <legend className="mb-2 text-sm font-medium">{t('profile.avatar')}</legend>
            {avatars.map((option) => (
              <label key={option} className="flex cursor-pointer items-center gap-1.5">
                <input type="radio" name="avatar" aria-label={t(`profile.avatar.${option}`)}
                  checked={avatar === option} onChange={() => { save.reset(); setAvatar(option) }} />
                <IdentityAvatar avatar={option} background={background} />
              </label>
            ))}
          </fieldset>
          <Field label={t('profile.background')}>
            {(props) => <Select {...props} value={background} disabled={save.isPending} onChange={(event) => {
              save.reset()
              const value = event.target.value
              setBackground(value === 'sea' || value === 'sand' ? value : 'iris')
            }}>
              <option value="iris">{t('profile.iris')}</option>
              <option value="sea">{t('profile.sea')}</option>
              <option value="sand">{t('profile.sand')}</option>
            </Select>}
          </Field>
          <Field label={t('profile.username')} hint={t('profile.usernameHint')}>
            {(props) => <Input {...props} value={username} dir="ltr" autoComplete="off"
              maxLength={24} pattern="[A-Za-z0-9_]{3,24}" disabled={save.isPending} onChange={(event) => {
                save.reset()
                setUsername(event.target.value)
              }} />}
          </Field>
          <fieldset disabled={save.isPending} className="space-y-2">
            <legend className="mb-2 text-sm font-medium">{t('profile.privacy')}</legend>
            <Checkbox label={t('profile.discoverable')} checked={discoverable}
              onChange={(event) => { save.reset(); setDiscoverable(event.target.checked) }} />
            <Checkbox label={t('profile.acceptInvites')} checked={acceptInvites}
              onChange={(event) => { save.reset(); setAcceptInvites(event.target.checked) }} />
          </fieldset>
        </details>
        {save.isError && <InlineAlert>{errorMessage(save.error).includes('profile_identity_username_key')
          ? t('profile.usernameTaken') : describeError(save.error, t)}</InlineAlert>}
        {save.isSuccess && <InlineAlert tone="success">{t('profile.saved')}</InlineAlert>}
        <Button type="submit" loading={save.isPending}>
          {t('common.save')}
        </Button>
      </form>
    </Card>
  )
}

export default function ProfilePage() {
  const { user, profile, loading, profileError, retryProfile } = useAuth()
  const { t } = useI18n()
  const identity = useQuery({
    queryKey: ['me', 'identity', profile?.id],
    enabled: !!profile,
    queryFn: async () => unwrap(
      await supabase.from('profile_identity').select('*').eq('user_id', profile!.id).maybeSingle(),
    ),
  })

  return (
    <>
      <PageHeader title={t('profile.title')} />
      {loading ? <LoadingState rows={2} /> :
        profileError ? <ErrorState error={profileError} onRetry={retryProfile} /> :
        !profile ? <EmptyState title={t('profile.missing')} /> :
        identity.isPending ? <LoadingState rows={2} /> :
        identity.isError ? <ErrorState error={identity.error} onRetry={() => void identity.refetch()} /> :
        <ProfileForm key={profile.id} profile={profile} identity={identity.data} email={user?.email ?? profile.email ?? undefined} />}
    </>
  )
}
