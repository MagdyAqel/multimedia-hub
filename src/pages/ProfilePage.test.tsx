import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../test/render'
import ProfilePage from './ProfilePage'

const { auth, update, eq, single } = vi.hoisted(() => ({
  auth: vi.fn(),
  update: vi.fn(),
  eq: vi.fn(),
  single: vi.fn(),
}))

vi.mock('../lib/auth', () => ({
  useAuth: auth,
  profileKey: (id: string) => ['me', 'profile', id],
}))
vi.mock('../lib/supabase', () => ({
  supabase: { from: () => ({ update }) },
}))

const profile = { id: 'user-1', full_name: 'Old name', preferred_locale: 'en' }
beforeEach(() => {
  auth.mockReturnValue({
    user: { email: 'student@example.test' },
    profile,
    loading: false,
    profileError: null,
  })
  update.mockReturnValue({ eq })
  eq.mockReturnValue({ select: () => ({ single }) })
  single.mockResolvedValue({ data: { ...profile, full_name: 'New name', preferred_locale: 'ar' }, error: null })
})

it('shows the account email and writes only editable profile fields', async () => {
  const user = userEvent.setup()
  renderWithProviders(<ProfilePage />)
  expect(screen.getByLabelText('Email')).toHaveValue('student@example.test')
  expect(screen.getByLabelText('Email')).toHaveAttribute('readonly')
  await user.clear(screen.getByLabelText('Full name'))
  await user.type(screen.getByLabelText('Full name'), ' New name ')
  await user.selectOptions(screen.getByLabelText('Preferred language'), 'ar')
  await user.click(screen.getByRole('button', { name: 'Save' }))

  expect(await screen.findByRole('status')).toHaveTextContent('Profile saved.')
  expect(update).toHaveBeenCalledWith({ full_name: 'New name', preferred_locale: 'ar' })
  expect(eq).toHaveBeenCalledWith('id', 'user-1')
})

it('offers to retry a failed profile load', async () => {
  const retryProfile = vi.fn()
  auth.mockReturnValue({ profileError: new Error('Failed to fetch'), retryProfile })
  renderWithProviders(<ProfilePage />)
  expect(screen.getByRole('alert')).toHaveTextContent(/Network error/)
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(retryProfile).toHaveBeenCalledOnce()
})
