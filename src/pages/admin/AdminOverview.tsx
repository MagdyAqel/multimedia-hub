import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { Card, ErrorState, LoadingState, PageHeader } from '../../components/ui'
import { useI18n } from '../../lib/i18n'
import { supabase } from '../../lib/supabase'

const metrics = [
  { table: 'courses', label: 'admin.courses', to: '/admin/courses' },
  { table: 'quizzes', label: 'admin.quizzes', to: '/admin/quizzes' },
  { table: 'profiles', label: 'admin.users', to: '/admin/users' },
  { table: 'quiz_attempts', label: 'admin.attemptTotal', to: '/admin/quizzes' },
] as const

export default function AdminOverview() {
  const { t, formatNumber } = useI18n()
  const overview = useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: async () => Promise.all(metrics.map(async (metric) => {
      const result = await supabase.from(metric.table).select('id', { count: 'exact', head: true })
      if (result.error) throw result.error
      return { ...metric, count: result.count ?? 0 }
    })),
  })

  return (
    <>
      <PageHeader title={t('admin.overview')} />
      {overview.isPending ? <LoadingState rows={2} /> : overview.isError ? (
        <ErrorState error={overview.error} onRetry={() => void overview.refetch()} />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {overview.data.map(({ table, to, label, count }) => (
            <Card key={table} className="min-w-0 p-5">
              <h2 className="text-sm font-medium"><Link to={to} className="hover:underline">{t(label)}</Link></h2>
              <p className="mt-1 text-2xl font-bold text-indigo-700 dark:text-indigo-300">{formatNumber(count)}</p>
            </Card>
          ))}
        </div>
      )}
    </>
  )
}
