import { useQuizAttempts } from '../../api/admin'
import { Button, EmptyState, ErrorState, InlineAlert, LoadingState } from '../../components/ui'
import { useI18n } from '../../lib/i18n'

export function QuizAttempts({ quizId }: { quizId: string }) {
  const { t, formatDate, formatNumber } = useI18n()
  const attempts = useQuizAttempts(quizId)
  const rows = attempts.data?.pages.flat() ?? []

  return (
    <section aria-labelledby="quiz-attempts">
      <h3 id="quiz-attempts" className="mb-3 text-lg font-semibold">{t('admin.quizAttempts')}</h3>
      {attempts.isPending ? (
        <LoadingState rows={2} />
      ) : attempts.isError && !attempts.data ? (
        <ErrorState error={attempts.error} onRetry={() => void attempts.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState icon="quiz" title={t('admin.noQuizAttempts')} />
      ) : (
        <div className="space-y-3">
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table aria-labelledby="quiz-attempts" className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800">
                <tr>
                  <th scope="col" className="p-3 text-start">{t('admin.studentName')}</th>
                  <th scope="col" className="p-3 text-start">{t('admin.kind')}</th>
                  <th scope="col" className="p-3 text-start">{t('quiz.score')}</th>
                  <th scope="col" className="p-3 text-start">{t('admin.attemptDate')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {rows.map((attempt) => (
                  <tr key={attempt.id}>
                    <td className="p-3">{attempt.profiles?.full_name || '—'}</td>
                    <td className="p-3">{t(attempt.mode === 'exam' ? 'quiz.examMode' : 'quiz.practiceMode')}</td>
                    <td className="p-3">{attempt.score == null || attempt.max_score == null ? '—' : t('common.of', {
                      a: formatNumber(attempt.score), b: formatNumber(attempt.max_score),
                    })}</td>
                    <td className="p-3">{formatDate(attempt.submitted_at ?? attempt.started_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {attempts.isFetchNextPageError && <InlineAlert>{t('search.pageError')}</InlineAlert>}
          {attempts.hasNextPage && (
            <Button variant="secondary" loading={attempts.isFetchingNextPage} onClick={() => void attempts.fetchNextPage()}>
              {t('common.loadMore')}
            </Button>
          )}
        </div>
      )}
    </section>
  )
}
