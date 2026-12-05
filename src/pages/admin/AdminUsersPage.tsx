import { useProfiles, useSetUserRole } from '../../api/admin'
import { Badge, Button, ErrorState, InlineAlert, LoadingState } from '../../components/ui'
import { useAuth } from '../../lib/auth'
import { describeError } from '../../lib/errors'
import { useI18n } from '../../lib/i18n'

export default function AdminUsersPage() {
  const { t, formatDate } = useI18n()
  const { user } = useAuth()
  const profiles = useProfiles()
  const setRole = useSetUserRole()

  return (
    <div>
      <p className="mb-4 text-sm text-slate-600 dark:text-slate-400">{t('admin.usersSubtitle')}</p>
      {setRole.isError && (
        <div className="mb-4">
          <InlineAlert>{describeError(setRole.error, t)}</InlineAlert>
        </div>
      )}
      {profiles.isPending ? (
        <LoadingState rows={4} />
      ) : profiles.isError ? (
        <ErrorState error={profiles.error} onRetry={() => void profiles.refetch()} />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600 dark:bg-slate-800/50 dark:text-slate-300">
              <tr>
                <th scope="col" className="px-4 py-3 text-start font-medium">{t('auth.fullName')}</th>
                <th scope="col" className="px-4 py-3 text-start font-medium">{t('auth.email')}</th>
                <th scope="col" className="px-4 py-3 text-start font-medium">{t('admin.role')}</th>
                <th scope="col" className="px-4 py-3 text-start font-medium">{t('admin.joined')}</th>
                <th scope="col" className="px-4 py-3"><span className="sr-only">{t('admin.role')}</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {profiles.data.map((p) => {
                const self = p.id === user?.id
                return (
                  <tr key={p.id}>
                    <td className="px-4 py-3 font-medium">
                      {p.full_name || '—'} {self && <span className="text-slate-600 dark:text-slate-400">{t('admin.you')}</span>}
                    </td>
                    <td className="px-4 py-3" dir="ltr">{p.email}</td>
                    <td className="px-4 py-3">
                      <Badge tone={p.role === 'admin' ? 'purple' : 'slate'}>{t(p.role === 'admin' ? 'admin.role.admin' : 'admin.role.student')}</Badge>
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-400">{formatDate(p.created_at)}</td>
                    <td className="px-4 py-3 text-end">
                      {!self && (
                        <Button
                          size="sm"
                          variant="secondary"
                          loading={setRole.isPending && setRole.variables?.userId === p.id}
                          onClick={() => setRole.mutate({ userId: p.id, role: p.role === 'admin' ? 'student' : 'admin' })}
                        >
                          {p.role === 'admin' ? t('admin.makeStudent') : t('admin.makeAdmin')}
                        </Button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
