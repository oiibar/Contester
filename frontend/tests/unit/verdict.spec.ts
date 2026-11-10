import type { SubmissionStatus } from '@/api/types'
import { formatTimeMs, isPending, pollDelay, VERDICTS, verdictText } from '@/lib/verdict'

const sub = (status: SubmissionStatus, extra: Partial<Parameters<typeof verdictText>[0]> = {}) => ({
  status,
  failedTest: null,
  passedCount: 0,
  totalCount: 0,
  ...extra,
})

describe('VERDICTS', () => {
  it('covers every status with a tone', () => {
    const all: SubmissionStatus[] = [
      'QUEUED',
      'RUNNING',
      'ACCEPTED',
      'WRONG_ANSWER',
      'TIME_LIMIT_EXCEEDED',
      'MEMORY_LIMIT_EXCEEDED',
      'RUNTIME_ERROR',
      'COMPILATION_ERROR',
      'INTERNAL_ERROR',
    ]
    for (const s of all) expect(VERDICTS[s].label).toBeTruthy()
    expect(VERDICTS.ACCEPTED.tone).toBe('success')
    expect(VERDICTS.WRONG_ANSWER.tone).toBe('danger')
    expect(VERDICTS.TIME_LIMIT_EXCEEDED.short).toBe('TLE')
  })
})

describe('isPending', () => {
  it('is true only while queued or running', () => {
    expect(isPending('QUEUED')).toBe(true)
    expect(isPending('RUNNING')).toBe(true)
    expect(isPending('ACCEPTED')).toBe(false)
    expect(isPending('INTERNAL_ERROR')).toBe(false)
  })
})

describe('verdictText', () => {
  it('names the failing test for test-level verdicts', () => {
    expect(verdictText(sub('WRONG_ANSWER', { failedTest: 3 }))).toBe('Wrong answer on test 3')
    expect(verdictText(sub('TIME_LIMIT_EXCEEDED', { failedTest: 1 }))).toBe(
      'Time limit exceeded on test 1',
    )
  })

  it('does not name a test for compilation errors', () => {
    expect(verdictText(sub('COMPILATION_ERROR', { failedTest: 1 }))).toBe('Compilation error')
  })

  it('shows progress while running', () => {
    expect(verdictText(sub('RUNNING', { passedCount: 2, totalCount: 10 }))).toBe(
      'Running tests (2/10)',
    )
    expect(verdictText(sub('RUNNING'))).toBe('Running tests')
  })

  it('says accepted', () => {
    expect(verdictText(sub('ACCEPTED', { passedCount: 5, totalCount: 5 }))).toBe('Accepted')
  })
})

describe('formatTimeMs', () => {
  it('formats milliseconds and seconds', () => {
    expect(formatTimeMs(31)).toBe('31 ms')
    expect(formatTimeMs(1500)).toBe('1.50 s')
    expect(formatTimeMs(null)).toBe('—')
  })
})

describe('pollDelay', () => {
  it('starts at one second and backs off to three', () => {
    expect([0, 1, 2, 3, 4, 10].map(pollDelay)).toEqual([1000, 1000, 1500, 2000, 3000, 3000])
  })
})
