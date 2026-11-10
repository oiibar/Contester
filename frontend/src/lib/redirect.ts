/** Only same-origin absolute paths are allowed as post-login redirects. */
export function safeRedirect(target: string | null | undefined, fallback = '/contests'): string {
  if (!target) return fallback
  if (!target.startsWith('/') || target.startsWith('//') || target.startsWith('/\\'))
    return fallback
  // Control characters (tabs, newlines, ...) can smuggle in another origin.
  if (Array.from(target).some((c) => c.charCodeAt(0) < 0x20 || c.charCodeAt(0) === 0x7f))
    return fallback
  return target
}

export const loginPath = (from: string) => `/login?redirect=${encodeURIComponent(from)}`
