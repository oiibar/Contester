import { cellLabel, cellText, minuteText } from '@/lib/standings'

const cell = (solved: boolean, attempts: number, solvedAtMinute: number | null = null) => ({
  problemId: 1,
  solved,
  attempts,
  solvedAtMinute,
})

describe('cellText', () => {
  it('shows "+" for a first-try solve', () => {
    expect(cellText(cell(true, 1, 12))).toBe('+')
  })

  it('shows the number of rejected attempts before the solve', () => {
    expect(cellText(cell(true, 3, 40))).toBe('+2')
  })

  it('shows rejected attempts when unsolved', () => {
    expect(cellText(cell(false, 3))).toBe('−3')
  })

  it('is empty when untouched', () => {
    expect(cellText(cell(false, 0))).toBe('')
    expect(cellText(undefined)).toBe('')
  })
})

describe('minuteText', () => {
  it('formats h:mm', () => {
    expect(minuteText(5)).toBe('0:05')
    expect(minuteText(65)).toBe('1:05')
    expect(minuteText(600)).toBe('10:00')
    expect(minuteText(null)).toBe('')
  })
})

describe('cellLabel', () => {
  it('describes cells for screen readers', () => {
    expect(cellLabel(cell(true, 1, 65), 'A')).toBe('A: solved at 1:05')
    expect(cellLabel(cell(true, 3, 65), 'A')).toBe('A: solved at 1:05 after 2 rejected attempts')
    expect(cellLabel(cell(false, 1), 'B')).toBe('B: 1 rejected attempt')
    expect(cellLabel(undefined, 'C')).toBe('C: not attempted')
  })
})
