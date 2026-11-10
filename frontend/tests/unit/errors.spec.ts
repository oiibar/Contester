import { errorMessage, fieldErrors, requestIdOf, statusOf } from '@/lib/errors'

const http = (status: number, data?: unknown) => ({ status, data })

describe('errorMessage', () => {
  it('explains network failures', () => {
    expect(errorMessage({ status: 'FETCH_ERROR', error: 'TypeError' })).toMatch(/reach the server/)
    expect(errorMessage({ status: 'TIMEOUT_ERROR', error: 'x' })).toMatch(/reach the server/)
  })

  it('shows Retry-After on 429', () => {
    expect(errorMessage(http(429, { retryAfter: 30 }))).toBe(
      'Too many requests. Try again in 30 seconds.',
    )
    expect(errorMessage(http(429, { retryAfter: 1 }))).toBe(
      'Too many requests. Try again in 1 second.',
    )
    expect(errorMessage(http(429, {}))).toMatch(/Too many requests/)
  })

  it('prefers the first field error, capitalised', () => {
    const e = http(400, {
      detail: 'Validation failed',
      errors: [
        { field: 'username', message: 'must match ^[A-Za-z0-9_]{3,20}$' },
        { field: 'email', message: 'is taken' },
      ],
    })
    expect(errorMessage(e)).toBe('Must match ^[A-Za-z0-9_]{3,20}$')
  })

  it('uses the problem detail', () => {
    expect(errorMessage(http(422, { detail: 'The contest has not started' }))).toBe(
      'The contest has not started',
    )
  })

  it('hides 500 details', () => {
    expect(errorMessage(http(500, { detail: 'NullPointerException' }))).toBe(
      'The server had a problem. Please try again.',
    )
  })

  it('falls back by status', () => {
    expect(errorMessage(http(404))).toMatch(/does not exist/)
    expect(errorMessage(http(503))).toMatch(/judge is temporarily unavailable/)
    expect(errorMessage(http(418))).toBe('Something went wrong. Please try again.')
    expect(errorMessage(undefined)).toBe('Something went wrong. Please try again.')
  })
})

describe('fieldErrors', () => {
  it('keys the first message per field', () => {
    const e = http(400, {
      errors: [
        { field: 'email', message: 'is taken' },
        { field: 'email', message: 'second' },
        { field: 'password', message: 'too short' },
      ],
    })
    expect(fieldErrors(e)).toEqual({ email: 'Is taken', password: 'Too short' })
  })

  it('is empty without problem details', () => {
    expect(fieldErrors({ status: 'FETCH_ERROR', error: 'x' })).toEqual({})
  })
})

describe('statusOf / requestIdOf', () => {
  it('reads status and request id', () => {
    const e = http(409, { requestId: 'abc' })
    expect(statusOf(e)).toBe(409)
    expect(requestIdOf(e)).toBe('abc')
    expect(statusOf(new Error('x'))).toBeNull()
  })
})
