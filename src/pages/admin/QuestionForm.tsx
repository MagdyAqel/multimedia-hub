import { useState, type FormEvent } from 'react'
import { QUESTION_IMAGE_TYPES, useSaveQuestion, type QuestionDraft } from '../../api/admin'
import { Button, Field, InlineAlert, Input, Select, Textarea } from '../../components/ui'
import { describeError } from '../../lib/errors'
import { useI18n } from '../../lib/i18n'
import type { QuestionType, QuestionWithKey } from '../../lib/types'

function blank(type: QuestionType): QuestionDraft['options'] {
  return type === 'true_false'
    ? [
        { label: 'True', is_correct: true },
        { label: 'False', is_correct: false },
      ]
    : [
        { label: '', is_correct: true },
        { label: '', is_correct: false },
        { label: '', is_correct: false },
        { label: '', is_correct: false },
      ]
}

export function QuestionForm({ quizId, question, onDone }: { quizId: string; question?: QuestionWithKey; onDone: () => void }) {
  const { t } = useI18n()
  const save = useSaveQuestion(quizId)
  const [image, setImage] = useState<File | null>()
  const [draft, setDraft] = useState<QuestionDraft>(() =>
    question
      ? {
          id: question.id,
          type: question.type,
          prompt: question.prompt,
          explanation: question.explanation,
          points: question.points,
          options: [...question.question_options]
            .sort((a, b) => a.sort_order - b.sort_order)
            .map((o) => ({ id: o.id, label: o.label, is_correct: o.is_correct })),
        }
      : { type: 'mcq', prompt: '', explanation: '', points: 1, options: blank('mcq') },
  )
  const setOption = (i: number, patch: Partial<QuestionDraft['options'][number]>) =>
    setDraft((d) => ({ ...d, options: d.options.map((o, j) => (j === i ? { ...o, ...patch } : o)) }))
  const markCorrect = (i: number) =>
    setDraft((d) => ({ ...d, options: d.options.map((o, j) => ({ ...o, is_correct: j === i })) }))

  function submit(e: FormEvent) {
    e.preventDefault()
    save.mutate({
      draft: { ...draft, options: draft.options.map((o) => ({ ...o, label: o.label.trim() })) }, image,
    }, { onSuccess: onDone })
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label={t('admin.questionImage')} hint={t('admin.questionImageHint')}>
        {(props) => <Input {...props} type="file" accept={Object.keys(QUESTION_IMAGE_TYPES).join(',')}
          disabled={save.isPending}
          onChange={(event) => {
            const file = event.target.files?.[0]
            if (file) setImage(file)
          }} />}
      </Field>
      {question?.image_path && image === undefined && (
        <Button variant="secondary" size="sm" disabled={save.isPending} onClick={() => setImage(null)}>
          {t('admin.removeQuestionImage')}
        </Button>
      )}
      <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
        <Field label={t('admin.questionType')}>
          {(p) => (
            <Select
              {...p}
              value={draft.type}
              disabled={!!question}
              onChange={(e) => {
                const type = e.target.value as QuestionType
                setDraft((d) => ({ ...d, type, options: blank(type) }))
              }}
            >
              <option value="mcq">{t('admin.type.mcq')}</option>
              <option value="true_false">{t('admin.type.true_false')}</option>
            </Select>
          )}
        </Field>
        <Field label={t('admin.points')}>
          {(p) => <Input {...p} type="number" min={1} max={100} required value={draft.points} onChange={(e) => setDraft({ ...draft, points: Number(e.target.value) })} />}
        </Field>
      </div>
      <Field label={t('admin.prompt')}>
        {(p) => <Textarea {...p} required dir="auto" maxLength={2000} value={draft.prompt} onChange={(e) => setDraft({ ...draft, prompt: e.target.value })} />}
      </Field>
      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium text-slate-700 dark:text-slate-300">{t('admin.options')}</legend>
        {draft.options.map((o, i) => (
          <div key={i} className="flex items-center gap-2">
            <input
              type="radio"
              name="correct"
              checked={o.is_correct}
              onChange={() => markCorrect(i)}
              aria-label={`${t('admin.correctOption')}: ${t('admin.option', { n: i + 1 })}`}
              className="size-4 accent-emerald-600"
            />
            <Input
              aria-label={t('admin.option', { n: i + 1 })}
              required
              dir="auto"
              value={o.label}
              readOnly={draft.type === 'true_false'}
              onChange={(e) => setOption(i, { label: e.target.value })}
            />
            {draft.type === 'mcq' && draft.options.length > 2 && (
              <Button
                variant="ghost"
                size="sm"
                aria-label={t('admin.removeOption', { n: i + 1 })}
                onClick={() => {
                  setDraft((d) => {
                    const options = d.options.filter((_, j) => j !== i)
                    if (!options.some((x) => x.is_correct)) options[0] = { ...options[0], is_correct: true }
                    return { ...d, options }
                  })
                }}
              >
                ×
              </Button>
            )}
          </div>
        ))}
        {draft.type === 'mcq' && draft.options.length < 8 && (
          <Button variant="ghost" size="sm" onClick={() => setDraft((d) => ({ ...d, options: [...d.options, { label: '', is_correct: false }] }))}>
            + {t('admin.addOption')}
          </Button>
        )}
      </fieldset>
      <Field label={t('admin.explanation')}>
        {(p) => <Textarea {...p} dir="auto" value={draft.explanation} onChange={(e) => setDraft({ ...draft, explanation: e.target.value })} />}
      </Field>
      {save.isError && <InlineAlert>{describeError(save.error, t)}</InlineAlert>}
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onDone}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" loading={save.isPending}>
          {t('common.save')}
        </Button>
      </div>
    </form>
  )
}
