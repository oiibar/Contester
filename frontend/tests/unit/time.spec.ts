import {
  formatCountdown,
  formatDuration,
  formatRelative,
  fromLocalInput,
  toLocalInput,
} from '@/lib/time'

const S = 1000
const M = 60 * S
const H = 60 * M
const D = 24 * H

describe('formatCountdown', () => {
  it('formats hours, minutes and seconds', () => {
    expect(formatCountdown(3 * H + 4 * M + 5 * S)).toBe('03:04:05')
  })

  it('prefixes whole days', () => {
    expect(formatCountdown(2 * D + 3 * H + 4 * M + 5 * S)).toBe('2d 03:04:05')
  })

  it('rounds partial seconds down', () => {
    expect(formatCountdown(59_999)).toBe('00:00:59')
  })

  it('clamps negative values to zero', () => {
    expect(formatCountdown(-5000)).toBe('00:00:00')
  })
})

describe('formatDuration', () => {
  it.each([
    [45 * M, '45 min'],
    [10 * S, '1 min'],
    [2 * H, '2 h'],
    [2 * H + 30 * M, '2 h 30 min'],
    [D, '1 day'],
    [3 * D + 4 * H, '3 days 4 h'],
  ])('%i ms -> %s', (ms, text) => {
    expect(formatDuration(ms)).toBe(text)
  })
})

describe('formatRelative', () => {
  const now = Date.parse('2026-11-10T12:00:00Z')
  it.each([
    ['2026-11-10T11:59:30Z', 'just now'],
    ['2026-11-10T11:55:00Z', '5 min ago'],
    ['2026-11-10T09:00:00Z', '3 h ago'],
    ['2026-11-09T12:00:00Z', '1 day ago'],
    ['2026-11-07T12:00:00Z', '3 days ago'],
  ])('%s -> %s', (iso, text) => {
    expect(formatRelative(iso, now)).toBe(text)
  })

  it('falls back to a date after a week', () => {
    expect(formatRelative('2026-10-01T12:00:00Z', now)).not.toMatch(/ago/)
  })
})

describe('datetime-local conversion', () => {
  it('round-trips through local time to a UTC ISO string', () => {
    const iso = '2026-11-10T14:30:00.000Z'
    expect(fromLocalInput(toLocalInput(iso))).toBe(iso)
  })

  it('produces the input format', () => {
    expect(toLocalInput('2026-11-10T14:30:00Z')).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)
  })

  it('rejects empty and invalid values', () => {
    expect(fromLocalInput('')).toBeNull()
    expect(fromLocalInput('not a date')).toBeNull()
    expect(toLocalInput('nope')).toBe('')
  })
})
