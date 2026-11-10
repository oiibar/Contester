export const CSRF_COOKIE = 'XSRF-TOKEN'
export const CSRF_HEADER = 'X-XSRF-TOKEN'

/** Reads a cookie by name from a `document.cookie`-style string. */
export function readCookie(name: string, cookies: string = document.cookie): string | null {
  for (const part of cookies.split(';')) {
    const eq = part.indexOf('=')
    if (eq === -1) continue
    if (part.slice(0, eq).trim() === name) {
      const value = part.slice(eq + 1).trim()
      try {
        return decodeURIComponent(value)
      } catch {
        return value
      }
    }
  }
  return null
}

export const csrfToken = (cookies?: string) => readCookie(CSRF_COOKIE, cookies)

export const isMutation = (method: string | undefined) =>
  !!method && !['GET', 'HEAD', 'OPTIONS'].includes(method.toUpperCase())

/** A 403 caused by a missing or stale CSRF token (the API says so in `detail`). */
export function isCsrfFailure(status: unknown, data: unknown): boolean {
  if (status !== 403 || !data || typeof data !== 'object') return false
  const d = data as { detail?: unknown; title?: unknown; type?: unknown }
  return [d.detail, d.title, d.type].some((v) => typeof v === 'string' && /csrf/i.test(v))
}
