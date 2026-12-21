import { useState } from 'react'
import { Link } from 'react-router'
import { useResourcePages } from '../api/catalog'
import { useBookmarkedQuestions, useMyCompletedResources } from '../api/student'
import { BookmarkQuestionButton } from '../components/BookmarkQuestionButton'
import { FilePreviewDialog } from '../components/FilePreview'
import { QuestionReview } from '../components/QuestionReview'
import { LoadMoreResources } from '../components/LoadMoreResources'
import { ResourceItem } from '../components/ResourceItem'
import { Tabs } from '../components/Tabs'
import { EmptyState, ErrorState, InlineAlert, LoadingState, PageHeader } from '../components/ui'
import { useAuth } from '../lib/auth'
import { useI18n } from '../lib/i18n'
import type { Resource } from '../lib/types'

export default function BookmarksPage() {
  const { t, pick } = useI18n()
  const [tab, setTab] = useState('questions')
  const questions = useBookmarkedQuestions()
  const { user } = useAuth()
  const resources = useResourcePages({ bookmarkedBy: user?.id }, !!user && tab === 'resources')
  const completed = useMyCompletedResources()
  const [preview, setPreview] = useState<Resource | null>(null)
  const saved = resources.data?.pages.flatMap((page) => page.rows) ?? []
  const tf = (l: string) => (l === 'True' ? t('quiz.true') : l === 'False' ? t('quiz.false') : l)

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={t('bookmarks.title')} />
      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'questions', label: t('bookmarks.questions'), count: questions.data?.length },
          { id: 'resources', label: t('bookmarks.resources'), count: resources.data?.pages[0]?.count ?? undefined },
        ]}
      >
        {tab === 'questions' &&
          (questions.isPending ? (
            <LoadingState rows={3} />
          ) : questions.isError ? (
            <ErrorState error={questions.error} onRetry={() => void questions.refetch()} />
          ) : questions.data.length === 0 ? (
            <EmptyState icon="bookmark" title={t('bookmarks.empty')} />
          ) : (
            <div className="space-y-4">
              {questions.data.map((q) => (
                <div key={q.id} className="space-y-2">
                  <QuestionReview
                    prompt={q.prompt}
                    options={q.options.map((o) => ({ ...o, label: tf(o.label) }))}
                    selectedOptionId={undefined}
                    revealed={q.revealed}
                    explanation={q.explanation}
                    header={
                      <Link to={`/quizzes/${q.quiz_id}`} className="text-xs font-medium text-indigo-700 hover:underline dark:text-indigo-300">
                        {pick(q.quiz, 'title')}
                      </Link>
                    }
                    actions={<BookmarkQuestionButton questionId={q.id} initial />}
                  />
                  {!q.revealed && <InlineAlert tone="info">{t('bookmarks.hidden')}</InlineAlert>}
                </div>
              ))}
            </div>
          ))}
        {tab === 'resources' &&
          (resources.isPending ? (
            <LoadingState rows={3} />
          ) : resources.isError && !resources.data ? (
            <ErrorState error={resources.error} onRetry={() => void resources.refetch()} />
          ) : saved.length === 0 ? (
            <EmptyState icon="bookmark" title={t('bookmarks.empty')} />
          ) : (
            <>
              <ul className="space-y-3">
                {saved.map((r) => (
                  <ResourceItem
                    key={r.id}
                    resource={r}
                    courseLabel={r.courses ? `${r.courses.code} · ${pick(r.courses, 'title')}` : undefined}
                    done={completed.data?.has(r.id)}
                    bookmarked
                    onPreview={setPreview}
                  />
                ))}
              </ul>
              <LoadMoreResources {...resources} />
            </>
          ))}
      </Tabs>
      <FilePreviewDialog resource={preview} onClose={() => setPreview(null)} />
    </div>
  )
}
