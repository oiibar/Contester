import { csrfToken, isCsrfFailure, isMutation, readCookie } from '@/lib/csrf'

describe('readCookie', () => {
  it('finds a cookie among others and decodes it', () => {
    expect(readCookie('XSRF-TOKEN', 'a=1; XSRF-TOKEN=abc%2D123; b=2')).toBe('abc-123')
  })

  it('does not match on a suffix', () => {
    expect(readCookie('TOKEN', 'XSRF-TOKEN=abc')).toBeNull()
  })

  it('keeps values with "=" and undecodable values', () => {
    expect(readCookie('x', 'x=a=b')).toBe('a=b')
    expect(readCookie('x', 'x=%E0%A4%A')).toBe('%E0%A4%A')
  })

  it('returns null when missing', () => {
    expect(readCookie('x', '')).toBeNull()
  })
})

describe('csrfToken', () => {
  it('reads XSRF-TOKEN from document.cookie by default', () => {
    document.cookie = 'XSRF-TOKEN=from-doc'
    expect(csrfToken()).toBe('from-doc')
    document.cookie = 'XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT'
  })
})

describe('isMutation', () => {
  it('is true for state-changing methods', () => {
    expect(['POST', 'put', 'PATCH', 'DELETE'].every(isMutation)).toBe(true)
    expect(['GET', 'HEAD', 'OPTIONS', undefined].some(isMutation)).toBe(false)
  })
})

describe('isCsrfFailure', () => {
  it('detects a CSRF 403', () => {
    expect(isCsrfFailure(403, { detail: 'Invalid CSRF token' })).toBe(true)
    expect(isCsrfFailure(403, { type: 'https://contester/errors/csrf' })).toBe(true)
  })

  it('ignores other 403s and statuses', () => {
    expect(isCsrfFailure(403, { detail: 'Admins only' })).toBe(false)
    expect(isCsrfFailure(401, { detail: 'csrf' })).toBe(false)
    expect(isCsrfFailure(403, undefined)).toBe(false)
  })
})
