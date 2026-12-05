import { fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../test/render'
import { ThemeToggle } from './layout/Toggles'
import { QuestionReview } from './QuestionReview'
import { Tabs } from './Tabs'
import { EmptyState, ErrorState, LoadingState, ProgressBar } from './ui'

describe('state components', () => {
  it('LoadingState is announced to screen readers', () => {
    renderWithProviders(<LoadingState />)
    expect(screen.getByRole('status')).toHaveTextContent('Loading…')
  })

  it('ErrorState translates server errors and retries', async () => {
    const retry = vi.fn()
    renderWithProviders(<ErrorState error={{ message: 'FORBIDDEN' }} onRetry={retry} />)
    expect(screen.getByRole('alert')).toHaveTextContent('You do not have permission to do this.')
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(retry).toHaveBeenCalledOnce()
  })

  it('ErrorState renders in Arabic', () => {
    renderWithProviders(<ErrorState error={{ message: 'TIME_UP' }} />, { locale: 'ar' })
    expect(screen.getByRole('alert')).toHaveTextContent('انتهى وقت هذا الامتحان.')
  })

  it('EmptyState shows its title', () => {
    renderWithProviders(<EmptyState title="Nothing here" />)
    expect(screen.getByText('Nothing here')).toBeInTheDocument()
  })

  it('ProgressBar exposes an accessible value', () => {
    renderWithProviders(<ProgressBar value={142} label="Course progress" />)
    const bar = screen.getByRole('progressbar', { name: 'Course progress' })
    expect(bar).toHaveAttribute('aria-valuenow', '100')
  })
})

describe('ThemeToggle', () => {
  it('toggles the dark class and remembers the choice', async () => {
    renderWithProviders(<ThemeToggle />)
    expect(document.documentElement.classList.contains('dark')).toBe(false)
    await userEvent.click(screen.getByRole('button', { name: 'Switch to dark mode' }))
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(localStorage.getItem('mmhub.theme')).toBe('dark')
    await userEvent.click(screen.getByRole('button', { name: 'Switch to light mode' }))
    expect(document.documentElement.classList.contains('dark')).toBe(false)
  })
})

describe('QuestionReview', () => {
  const options = [
    { id: 'a', label: 'Text', is_correct: false },
    { id: 'b', label: 'Video', is_correct: true },
  ]

  it('marks a wrong answer and shows the correct one with the explanation', () => {
    renderWithProviders(<QuestionReview prompt="Which is continuous?" options={options} selectedOptionId="a" explanation="Video changes over time." />)
    expect(screen.getByText('Incorrect')).toBeInTheDocument()
    expect(screen.getByText('Your answer')).toBeInTheDocument()
    expect(screen.getByText('Correct answer')).toBeInTheDocument()
    expect(screen.getByText('Video changes over time.')).toBeInTheDocument()
  })

  it('hides the key when not revealed', () => {
    renderWithProviders(
      <QuestionReview
        prompt="Hidden?"
        options={options.map((o) => ({ ...o, is_correct: null }))}
        revealed={false}
        explanation={null}
      />,
    )
    expect(screen.queryByText('Correct answer')).not.toBeInTheDocument()
    expect(screen.queryByText('Explanation')).not.toBeInTheDocument()
  })
})

describe('Tabs', () => {
  function Harness() {
    const [active, setActive] = useState('one')
    return (
      <Tabs
        active={active}
        onChange={setActive}
        tabs={[
          { id: 'one', label: 'One' },
          { id: 'two', label: 'Two', count: 3 },
        ]}
      >
        <p>Panel {active}</p>
      </Tabs>
    )
  }

  it('supports click and arrow-key navigation', async () => {
    renderWithProviders(<Harness />)
    expect(screen.getByRole('tab', { name: 'One' })).toHaveAttribute('aria-selected', 'true')
    await userEvent.click(screen.getByRole('tab', { name: /Two/ }))
    expect(screen.getByText('Panel two')).toBeInTheDocument()
    fireEvent.keyDown(screen.getByRole('tablist'), { key: 'Home' })
    expect(screen.getByText('Panel one')).toBeInTheDocument()
    document.documentElement.dir = 'ltr'
    fireEvent.keyDown(screen.getByRole('tablist'), { key: 'ArrowRight' })
    expect(screen.getByText('Panel two')).toBeInTheDocument()
  })
})
