import { describe, expect, it } from 'vitest'
import { CSV_TEMPLATE, parseQuestionsCsv, parseQuestionsFile, parseQuestionsJson, validateQuestion } from './questionImport'

describe('parseQuestionsCsv', () => {
  it('parses the bundled template', () => {
    const r = parseQuestionsCsv(CSV_TEMPLATE)
    expect(r.errors).toEqual([])
    expect(r.questions).toHaveLength(2)
    expect(r.questions[0]).toMatchObject({ type: 'mcq', points: 1 })
    expect(r.questions[0].options.map((o) => o.is_correct)).toEqual([false, false, true, false])
    expect(r.questions[1].options).toEqual([
      { label: 'True', is_correct: false },
      { label: 'False', is_correct: true },
    ])
  })

  it('handles BOM, quoted commas, Arabic text and answer by number or text', () => {
    const csv =
      '﻿type,prompt,option_a,option_b,option_c,correct,points\n' +
      'mcq,"ما هي وحدة الصورة، الأساسية؟",البكسل,البايت,الإطار,1,2\n' +
      'mcq,"Pick, one",red,green,blue,blue,\n' +
      'tf,"Arabic boolean",,,,صح,\n'
    const r = parseQuestionsCsv(csv)
    expect(r.errors).toEqual([])
    expect(r.questions[0].prompt).toContain('،')
    expect(r.questions[0].options[0].is_correct).toBe(true)
    expect(r.questions[0].points).toBe(2)
    expect(r.questions[1].options[2].is_correct).toBe(true)
    expect(r.questions[2].options[0].is_correct).toBe(true)
  })

  it('reports missing columns and row-level problems', () => {
    expect(parseQuestionsCsv('prompt,correct\nx,A').errors[0].message).toMatch(/missing column "type"/)
    const r = parseQuestionsCsv(
      'type,prompt,option_a,option_b,correct,points\n' +
        'essay,x,a,b,A,1\n' +
        'mcq,,a,b,A,1\n' +
        'mcq,ok,a,b,Z,1\n' +
        'mcq,ok,a,b,A,500\n',
    )
    expect(r.questions).toHaveLength(0)
    expect(r.errors.map((e) => e.row)).toEqual([1, 2, 3, 4])
    expect(r.errors[0].message).toMatch(/unknown type/)
    expect(r.errors[1].message).toMatch(/prompt is required/)
    expect(r.errors[2].message).toMatch(/cannot match/)
    expect(r.errors[3].message).toMatch(/points/)
  })

  it('rejects an empty file', () => {
    expect(parseQuestionsCsv('type,prompt,correct\n').errors[0].message).toMatch(/no questions/)
  })
})

describe('parseQuestionsJson', () => {
  it('accepts option objects, string options with a letter, and boolean true/false', () => {
    const r = parseQuestionsJson(
      JSON.stringify([
        { type: 'mcq', prompt: 'A?', options: [{ label: 'x' }, { label: 'y', is_correct: true }], explanation: 'e' },
        { type: 'multiple_choice', question: 'B?', options: ['1', '2', '3'], correct: 'C', points: 3 },
        { type: 'true_false', prompt: 'C?', correct: false },
      ]),
    )
    expect(r.errors).toEqual([])
    expect(r.questions).toHaveLength(3)
    expect(r.questions[1]).toMatchObject({ prompt: 'B?', points: 3 })
    expect(r.questions[1].options[2].is_correct).toBe(true)
    expect(r.questions[2].options[1].is_correct).toBe(true)
  })

  it('accepts a { questions: [...] } wrapper', () => {
    const r = parseQuestionsJson('{"questions":[{"type":"tf","prompt":"x","correct":"true"}]}')
    expect(r.questions).toHaveLength(1)
  })

  it('reports invalid JSON and invalid questions', () => {
    expect(parseQuestionsJson('{nope').errors[0].message).toMatch(/invalid JSON/)
    expect(parseQuestionsJson('{"a":1}').errors[0].message).toMatch(/expected an array/)
    const r = parseQuestionsJson(
      '[{"type":"mcq","prompt":"x","options":[{"label":"a","is_correct":true},{"label":"b","is_correct":true}]}]',
    )
    expect(r.errors[0]).toEqual({ row: 1, message: 'exactly one option must be correct' })
  })
})

describe('validateQuestion', () => {
  it('mirrors the database rules', () => {
    const base = { type: 'mcq' as const, prompt: 'p', explanation: '', points: 1 }
    expect(validateQuestion({ ...base, options: [{ label: 'a', is_correct: true }] })).toContain(
      'multiple-choice questions need 2 to 8 options',
    )
    expect(
      validateQuestion({
        ...base,
        type: 'true_false',
        options: [
          { label: 'a', is_correct: true },
          { label: 'b', is_correct: false },
          { label: 'c', is_correct: false },
        ],
      }),
    ).toContain('true/false questions need exactly 2 options')
    expect(
      validateQuestion({
        ...base,
        options: [
          { label: 'a', is_correct: true },
          { label: ' ', is_correct: false },
        ],
      }),
    ).toContain('option labels cannot be empty')
  })
})

describe('parseQuestionsFile', () => {
  it('chooses the parser from the extension', () => {
    expect(parseQuestionsFile('Q.JSON', '[]').errors[0].message).toMatch(/no questions/)
    expect(parseQuestionsFile('q.csv', CSV_TEMPLATE).questions).toHaveLength(2)
  })
})
