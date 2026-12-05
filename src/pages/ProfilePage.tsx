import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Button, Card, EmptyState, ErrorState, Field, InlineAlert, Input, LoadingState, PageHeader, Select } from '../components/ui'
import { profileKey, useAuth } from '../lib/auth'
import { describeError, unwrap } from '../lib/errors'
import { useI18n } from '../lib/i18n'
import { supabase } from '../lib/supabase'
import type { Locale, Profile } from '../lib/types'

interface ProfileFormProps {
  email: string | undefined
  profile: Profile
}

function ProfileForm({ email, profile }: ProfileFormProps) {
  const { t, locale, setLocale } = useI18n()
  const queryClient = useQueryClient()
  const [fullName, setFullName] = useState(profile.full_name ?? '')
  const [language, setLanguage] = useState<Locale>(profile.preferred_locale === 'en' ? 'en' : 'ar')
  const save = useMutation({
    mutationFn: async () => unwrap(
      await supabase.from('profiles')
        .update({ full_name: fullName.trim() || null, preferred_locale: language })
        .eq('id', profile.id)
        .select()
        .single(),
    ),
    onSuccess: (updated) => {
      if (!queryClient.getQueryData(profileKey(profile.id))) return
      queryClient.setQueryData(profileKey(profile.id), updated)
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
        {save.isError && <InlineAlert>{describeError(save.error, t)}</InlineAlert>}
        {save.isSuccess && <InlineAlert tone="success">{t('profile.saved')}</InlineAlert>}
        <Button type="submit" loading={save.isPending} disabled={
          fullName.trim() === (profile.full_name ?? '') && language === profile.preferred_locale && language === locale
        }>
          {t('common.save')}
        </Button>
      </form>
    </Card>
  )
}

export default function ProfilePage() {
  const { user, profile, loading, profileError, retryProfile } = useAuth()
  const { t } = useI18n()

  return (
    <>
      <PageHeader title={t('profile.title')} />
      {loading ? <LoadingState rows={2} /> :
        profileError ? <ErrorState error={profileError} onRetry={retryProfile} /> :
        !profile ? <EmptyState title={t('profile.missing')} /> :
        <ProfileForm key={profile.id} profile={profile} email={user?.email ?? profile.email ?? undefined} />}
    </>
  )
}
