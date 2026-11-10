import { loginPath, safeRedirect } from '@/lib/redirect'

describe('safeRedirect', () => {
  it.each(['/contests', '/problems/7?tab=1#x', '/'])('keeps same-origin path %s', (p) => {
    expect(safeRedirect(p)).toBe(p)
  })

  it.each([
    'https://evil.example',
    '//evil.example',
    '/\\evil.example',
    'javascript:alert(1)',
    'contests',
    '/\tevil',
    '/\nevil',
    '/a\u007f',
  ])('rejects %j', (p) => {
    expect(safeRedirect(p)).toBe('/contests')
  })

  it('uses the fallback when missing', () => {
    expect(safeRedirect(null)).toBe('/contests')
    expect(safeRedirect('', '/')).toBe('/')
  })
})

describe('loginPath', () => {
  it('encodes the target', () => {
    expect(loginPath('/problems/7?x=1')).toBe('/login?redirect=%2Fproblems%2F7%3Fx%3D1')
  })
})
