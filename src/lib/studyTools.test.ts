import { describe, expect, it } from 'vitest'
import { calculateGpa, calculateGrade, focusRemaining, newGradeItem, numberField } from './studyTools'

describe('personal grade calculations', () => {
  const quiz = { ...newGradeItem(), maximum: '20', weight: '40', attempts: '12, 18' }
  const final = { ...newGradeItem(), weight: '60' }

  it('converts raw marks and solves for the remaining final', () => {
    const result = calculateGrade([quiz, final], '84')
    expect(result).toMatchObject({ invalid: false, earned: 36, remaining: 60, required: 80 })
    expect(calculateGrade([{ ...quiz, method: 'average' }, final], '84').earned).toBe(30)
  })

  it('handles localized input, zero credit and impossible goals', () => {
    expect(numberField('۲۵٫٥')).toBe(25.5)
    expect(numberField('2e2')).toBeNull()
    expect(calculateGrade([{ ...quiz, attempts: '0' }, final], '100').required).toBeGreaterThan(100)
    expect(calculateGrade([quiz, { ...final, attempts: '100' }], '100').required).toBeNull()
  })

  it('rejects marks outside bounds, overweight and targets above 100', () => {
    expect(calculateGrade([{ ...quiz, attempts: '21' }], '80').invalid).toBe(true)
    expect(calculateGrade([quiz, { ...final, weight: '61' }], '80').invalid).toBe(true)
    expect(calculateGrade([quiz], '101').targetInvalid).toBe(true)
  })

  it('weights semester and previous points by credits on a custom scale', () => {
    const courses = [{ name: 'A', credits: '3', points: '4' }, { name: 'B', credits: '1', points: '2' }]
    expect(calculateGpa(courses, '5', '3', '12')).toEqual({ invalid: false, semester: 3.5, cumulative: 3.125 })
    expect(calculateGpa(courses, '3', '3', '12').invalid).toBe(true)
    expect(calculateGpa([], '5', '0', '0').cumulative).toBeNull()
    expect(calculateGpa([], '5', '1', '0').invalid).toBe(true)
  })
})

it('reconstructs running time from a deadline and preserves paused time', () => {
  expect(focusRemaining(90_000, 60_000, 50_000)).toBe(40_000)
  expect(focusRemaining(90_000, 60_000, 96_000)).toBe(0)
  expect(focusRemaining(null, 40_000, 900_000)).toBe(40_000)
})
