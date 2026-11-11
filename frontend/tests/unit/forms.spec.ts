import { toContestInput } from '@/features/admin/contestForm'
import { validateTests } from '@/features/admin/tests'
import { isNetworkError, newRequestId } from '@/lib/requestId'
import {
  compact,
  validateEmail,
  validateIntRange,
  validateLength,
  validatePassword,
  validateUsername,
} from '@/lib/validation'
import { toLocalInput } from '@/lib/time'

describe('validation mirrors the API rules', () => {
  it('e-mail', () => {
    expect(validateEmail('ada@example.com')).toBeUndefined()
    expect(validateEmail('')).toBeTruthy()
    expect(validateEmail('nope')).toBeTruthy()
    expect(validateEmail(`${'a'.repeat(250)}@x.io`)).toBeTruthy()
  })

  it('username', () => {
    expect(validateUsername('ada_99')).toBeUndefined()
    expect(validateUsername('ab')).toBeTruthy()
    expect(validateUsername('a'.repeat(21))).toBeTruthy()
    expect(validateUsername('ada-lovelace')).toBeTruthy()
  })

  it('password', () => {
    expect(validatePassword('secret123')).toBeUndefined()
    expect(validatePassword('short1')).toBeTruthy()
    expect(validatePassword('lettersonly')).toBeTruthy()
    expect(validatePassword('12345678')).toBeTruthy()
    expect(validatePassword(`a1${'x'.repeat(127)}`)).toBeTruthy()
  })

  it('length and integer ranges', () => {
    expect(validateLength('ab', { label: 'Title', min: 3, max: 120 })).toMatch(/at least 3/)
    expect(validateLength('', { label: 'Title', min: 3, max: 120 })).toBe('Title is required')
    expect(validateLength('x'.repeat(11), { label: 'Bio', max: 10 })).toMatch(/at most 10/)
    expect(validateIntRange('250', { label: 'Time', min: 250, max: 10_000 })).toBeUndefined()
    expect(validateIntRange('1.5', { label: 'Time', min: 1, max: 9 })).toMatch(/whole number/)
    expect(validateIntRange('0', { label: 'Time', min: 1, max: 9 })).toMatch(/between 1 and 9/)
  })

  it('compact drops valid fields', () => {
    expect(compact({ a: undefined, b: 'bad' })).toEqual({ b: 'bad' })
  })
})

describe('toContestInput', () => {
  const base = {
    title: 'Round 1',
    description: '# Hi',
    startsAt: toLocalInput('2026-12-01T10:00:00Z'),
    endsAt: toLocalInput('2026-12-01T12:00:00Z'),
    published: true,
  }

  it('converts local datetimes to UTC ISO strings', () => {
    const { input, errors } = toContestInput(base)
    expect(errors).toEqual({})
    expect(input).toEqual({
      title: 'Round 1',
      description: '# Hi',
      startsAt: '2026-12-01T10:00:00.000Z',
      endsAt: '2026-12-01T12:00:00.000Z',
      published: true,
    })
  })

  it('requires the end after the start and at most 30 days', () => {
    expect(toContestInput({ ...base, endsAt: base.startsAt }).errors.endsAt).toMatch(/after/)
    const late = toLocalInput('2027-01-15T10:00:00Z')
    expect(toContestInput({ ...base, endsAt: late }).errors.endsAt).toMatch(/30 days/)
  })

  it('validates the title and dates', () => {
    const { input, errors } = toContestInput({ ...base, title: 'ab', startsAt: '' })
    expect(input).toBeUndefined()
    expect(Object.keys(errors).sort()).toEqual(['startsAt', 'title'])
  })
})

describe('validateTests', () => {
  const t = { input: '1', expectedOutput: '1', sample: false }
  it('needs 1–100 tests', () => {
    expect(validateTests([])).toEqual(['Add at least one test.'])
    expect(validateTests([t])).toEqual([])
    expect(validateTests(Array(101).fill(t))).toEqual(['At most 100 tests are allowed.'])
  })

  it('limits each field to 1 MB', () => {
    expect(validateTests([{ ...t, input: 'x'.repeat(1024 * 1024 + 1) }])).toEqual([
      'Test 1: input is larger than 1 MB.',
    ])
  })
})

describe('request ids', () => {
  it('are v4 UUIDs and unique', () => {
    const a = newRequestId()
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    expect(newRequestId()).not.toBe(a)
  })

  it('falls back without randomUUID', () => {
    const original = crypto.randomUUID
    Object.defineProperty(crypto, 'randomUUID', { value: undefined, configurable: true })
    try {
      expect(newRequestId()).toMatch(/^[0-9a-f-]{36}$/)
    } finally {
      Object.defineProperty(crypto, 'randomUUID', { value: original, configurable: true })
    }
  })

  it('treats only transport failures as network errors', () => {
    expect(isNetworkError({ status: 'FETCH_ERROR' })).toBe(true)
    expect(isNetworkError({ status: 500 })).toBe(false)
    expect(isNetworkError(null)).toBe(false)
  })
})
