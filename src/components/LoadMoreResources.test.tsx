import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { renderWithProviders } from '../test/render'
import { LoadMoreResources } from './LoadMoreResources'

it('offers a retry when loading the next page fails', async () => {
  const fetchNextPage = vi.fn()
  renderWithProviders(<LoadMoreResources hasNextPage isFetchNextPageError isFetchingNextPage={false} fetchNextPage={fetchNextPage} />)
  expect(screen.getByRole('alert')).toHaveTextContent('The next page could not be loaded.')
  await userEvent.click(screen.getByRole('button', { name: 'Load more' }))
  expect(fetchNextPage).toHaveBeenCalledOnce()
})

it('hides the pager when no more results remain', () => {
  renderWithProviders(<LoadMoreResources hasNextPage={false} isFetchNextPageError={false} isFetchingNextPage={false} fetchNextPage={vi.fn()} />)
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
})
