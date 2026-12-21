import { useSearchParams } from 'react-router'
import { Tabs } from '../../components/Tabs'
import { PageHeader } from '../../components/ui'
import { useAuth } from '../../lib/auth'
import { useI18n } from '../../lib/i18n'
import Focus from './Focus'
import Grades from './Grades'

export default function StudyPage() {
  const { user } = useAuth()
  const { t } = useI18n()
  const [params, setParams] = useSearchParams()
  const active = params.get('tool') === 'focus' ? 'focus' : 'grades'
  if (!user) return null

  return (
    <>
      <PageHeader title={t('study.title')} />
      <Tabs active={active} tabs={[
        { id: 'grades', label: t('study.grades') },
        { id: 'focus', label: t('study.timer') },
      ]} onChange={(tool) => setParams({ tool }, { replace: true })}>
        {active === 'grades' ? <Grades key={user.id} userId={user.id} /> : <Focus key={user.id} userId={user.id} />}
      </Tabs>
    </>
  )
}
