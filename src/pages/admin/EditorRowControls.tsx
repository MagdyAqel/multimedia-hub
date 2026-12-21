import { useState } from 'react'
import { useBulkPublish, useMoveAdminItem } from '../../api/admin'
import { Button, Icon, InlineAlert } from '../../components/ui'
import { describeError } from '../../lib/errors'
import { useI18n } from '../../lib/i18n'

type MoveMutation = ReturnType<typeof useMoveAdminItem>

export function OrderButtons({ move, id, label, start, end }: {
  move: MoveMutation
  id: string
  label: string
  start: boolean
  end: boolean
}) {
  const { t } = useI18n()
  return (
    <div className="flex items-center gap-1">
      <Button variant="ghost" size="sm" aria-label={t('admin.moveUp', { name: label })}
        disabled={start || move.isPending} onClick={() => move.mutate({ id, direction: -1 })}>
        <Icon name="chevron" className="size-4 -rotate-90" />
      </Button>
      <Button variant="ghost" size="sm" aria-label={t('admin.moveDown', { name: label })}
        disabled={end || move.isPending} onClick={() => move.mutate({ id, direction: 1 })}>
        <Icon name="chevron" className="size-4 rotate-90" />
      </Button>
    </div>
  )
}

export function usePublicationSelection(table: Parameters<typeof useBulkPublish>[0], rows: { id: string }[]) {
  const [selected, setSelected] = useState<Set<string>>(() => new Set())
  const mutation = useBulkPublish(table)
  const ids = rows.filter((row) => selected.has(row.id)).map((row) => row.id)
  function toggle(id: string) {
    setSelected((prior) => {
      const next = new Set(prior)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }
  function publish(isPublished: boolean) {
    mutation.mutate({ ids, isPublished }, { onSuccess: () => setSelected(new Set()) })
  }
  return { selected, count: ids.length, toggle, publish, pending: mutation.isPending, error: mutation.error }
}

type Selection = ReturnType<typeof usePublicationSelection>

export function PublicationActions({ selection }: { selection: Selection }) {
  const { t } = useI18n()
  if (!selection.count && !selection.error) return null
  return (
    <div className="mb-3 space-y-2">
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" disabled={selection.pending || !selection.count} onClick={() => selection.publish(true)}>
          {t('admin.publishSelected', { n: selection.count })}
        </Button>
        <Button size="sm" variant="secondary" disabled={selection.pending || !selection.count} onClick={() => selection.publish(false)}>
          {t('admin.unpublishSelected', { n: selection.count })}
        </Button>
      </div>
      {selection.error && <InlineAlert>{describeError(selection.error, t)}</InlineAlert>}
    </div>
  )
}

export function PublicationCheckbox({ selection, id, label }: { selection: Selection; id: string; label: string }) {
  const { t } = useI18n()
  return <input type="checkbox" aria-label={t('admin.selectItem', { name: label })}
    className="size-4 shrink-0 accent-indigo-600" disabled={selection.pending}
    checked={selection.selected.has(id)} onChange={() => selection.toggle(id)} />
}
