import { useState } from 'react'
import { useToggleQuestionBookmark } from '../api/student'
import { useI18n } from '../lib/i18n'
import { Icon } from './ui'

export function BookmarkQuestionButton({ questionId, initial }: { questionId: string; initial: boolean }) {
  const { t } = useI18n()
  const [on, setOn] = useState(initial)
  const toggle = useToggleQuestionBookmark()
  const label = on ? t('quiz.unbookmark') : t('quiz.bookmark')
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={label}
      title={label}
      disabled={toggle.isPending}
      onClick={() => {
        const next = !on
        setOn(next)
        toggle.mutate({ id: questionId, on: next }, { onError: () => setOn(!next) })
      }}
      className="rounded-lg p-2 text-slate-500 hover:bg-purple-50 hover:text-purple-700 disabled:opacity-60 dark:hover:bg-slate-800"
    >
      <Icon name="bookmark" filled={on} className={`size-5 ${on ? 'text-purple-600 dark:text-purple-400' : ''}`} />
    </button>
  )
}
