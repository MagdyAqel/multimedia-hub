import { useState } from 'react'
import { useImportQuestions } from '../../api/admin'
import { Button, Field, InlineAlert, Input } from '../../components/ui'
import { describeError } from '../../lib/errors'
import { useI18n } from '../../lib/i18n'
import { CSV_TEMPLATE, parseQuestionsFile, type ImportResult } from '../../lib/questionImport'

export function ImportQuestions({ quizId, onDone }: { quizId: string; onDone: () => void }) {
  const { t } = useI18n()
  const importer = useImportQuestions(quizId)
  const [result, setResult] = useState<ImportResult | null>(null)
  const [imported, setImported] = useState<number | null>(null)

  async function onFile(file: File | undefined) {
    setResult(null)
    setImported(null)
    if (!file) return
    const text = await file.text()
    setResult(parseQuestionsFile(file.name, text))
  }

  const templateHref = `data:text/csv;charset=utf-8,${encodeURIComponent(CSV_TEMPLATE)}`
  const ok = result && result.errors.length === 0 && result.questions.length > 0

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600 dark:text-slate-400">{t('admin.importHelp')}</p>
      <a href={templateHref} download="questions-template.csv" className="text-sm font-medium text-indigo-700 underline-offset-2 hover:underline dark:text-indigo-300">
        {t('admin.downloadTemplate')}
      </a>
      <Field label={t('admin.importFile')}>
        {(p) => <Input {...p} type="file" accept=".csv,.json,text/csv,application/json" onChange={(e) => void onFile(e.target.files?.[0])} />}
      </Field>
      {result && result.errors.length > 0 && (
        <InlineAlert>
          <p className="mb-1 font-medium">{t('admin.importErrors')}</p>
          <ul className="max-h-48 list-inside list-disc overflow-y-auto" dir="ltr">
            {result.errors.slice(0, 50).map((e, i) => (
              <li key={i}>{e.row > 0 ? `#${e.row}: ${e.message}` : e.message}</li>
            ))}
          </ul>
        </InlineAlert>
      )}
      {ok && imported === null && <InlineAlert tone="info">{t('admin.importPreview', { n: result.questions.length })}</InlineAlert>}
      {imported !== null && <InlineAlert tone="success">{t('admin.imported', { n: imported })}</InlineAlert>}
      {importer.isError && <InlineAlert>{describeError(importer.error, t)}</InlineAlert>}
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onDone}>
          {t('common.close')}
        </Button>
        {ok && imported === null && (
          <Button loading={importer.isPending} onClick={() => importer.mutate(result.questions, { onSuccess: (n) => setImported(n) })}>
            {t('admin.importConfirm', { n: result.questions.length })}
          </Button>
        )}
      </div>
    </div>
  )
}
