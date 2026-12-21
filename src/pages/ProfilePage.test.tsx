import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../test/render'
import ProfilePage from './ProfilePage'

const { auth, rpc } = vi.hoisted(() => ({ auth: vi.fn(), rpc: vi.fn() }))
vi.mock('../lib/auth', () => ({
  useAuth: auth,
  profileKey: (id: string) => ['me', 'profile', id],
}))
vi.mock('../lib/supabase', () => ({
  supabase: {
    rpc,
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }),
  },
}))

const profile = { id: 'user-1', full_name: 'Old name', preferred_locale: 'en' }
beforeEach(() => {
  auth.mockReturnValue({ user: { email: 'student@example.test' }, profile, loading: false, profileError: null })
  rpc.mockResolvedValue({ data: { ...profile, full_name: 'New name', preferred_locale: 'ar' }, error: null })
})

it('keeps the email read-only and saves the selected identity with private defaults', async () => {
  const user = userEvent.setup()
  renderWithProviders(<ProfilePage />)
  expect(await screen.findByLabelText('Email')).toHaveValue('student@example.test')
  expect(screen.getByLabelText('Email')).toHaveAttribute('readonly')
  await user.clear(screen.getByLabelText('Full name'))
  await user.type(screen.getByLabelText('Full name'), ' New name ')
  await user.selectOptions(screen.getByLabelText('Preferred language'), 'ar')
  await user.type(screen.getByLabelText('Username'), 'New_name')
  await user.click(screen.getByRole('radio', { name: 'Maker' }))
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByRole('status')).toHaveTextContent('Profile saved.')
  expect(rpc).toHaveBeenCalledWith('save_profile_identity', {
    p_name: 'New name', p_locale: 'ar', p_username: 'New_name', p_avatar: 'maker',
    p_background: 'iris', p_discoverable: false, p_accept_invites: false,
  })
})

it('offers to retry a failed profile load', async () => {
  const retryProfile = vi.fn()
  auth.mockReturnValue({ profileError: new Error('Failed to fetch'), retryProfile })
  renderWithProviders(<ProfilePage />)
  expect(screen.getByRole('alert')).toHaveTextContent(/Network error/)
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(retryProfile).toHaveBeenCalledOnce()
})
