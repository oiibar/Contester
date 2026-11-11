import { contestStatus, countdownLabel, problemLabel, tabFor } from '@/lib/contest'

const start = '2026-11-10T12:00:00Z'
const end = '2026-11-10T14:00:00Z'
const at = (iso: string) => Date.parse(iso)

describe('contestStatus', () => {
  it('is UPCOMING before the start', () => {
    expect(contestStatus(start, end, at('2026-11-10T11:59:59Z'))).toBe('UPCOMING')
  })

  it('is ONGOING from the start until just before the end', () => {
    expect(contestStatus(start, end, at(start))).toBe('ONGOING')
    expect(contestStatus(start, end, at('2026-11-10T13:59:59Z'))).toBe('ONGOING')
  })

  it('is ENDED at and after the end', () => {
    expect(contestStatus(start, end, at(end))).toBe('ENDED')
  })
})

describe('countdownLabel', () => {
  it('counts down to the start', () => {
    expect(countdownLabel(start, end, at('2026-11-09T10:00:00Z'))).toBe('Starts in 1d 02:00:00')
  })

  it('counts down to the end while running', () => {
    expect(countdownLabel(start, end, at('2026-11-10T13:50:00Z'))).toBe('Ends in 00:10:00')
  })

  it('says ended afterwards', () => {
    expect(countdownLabel(start, end, at('2026-11-11T00:00:00Z'))).toBe('Ended')
  })
})

describe('tabFor', () => {
  it('maps URL keys to API statuses', () => {
    expect(tabFor('upcoming').status).toBe('UPCOMING')
    expect(tabFor('past').status).toBe('ENDED')
  })

  it('defaults to ongoing for unknown or missing keys', () => {
    expect(tabFor(null).status).toBe('ONGOING')
    expect(tabFor('bogus').key).toBe('ongoing')
  })
})

describe('problemLabel', () => {
  it.each([
    [1, 'A'],
    [2, 'B'],
    [26, 'Z'],
    [27, 'AA'],
    [52, 'AZ'],
    [53, 'BA'],
  ])('%i -> %s', (pos, label) => {
    expect(problemLabel(pos)).toBe(label)
  })
})
