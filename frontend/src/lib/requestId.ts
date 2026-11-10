/** Idempotency key for POST /problems/{id}/submissions. */
export function newRequestId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  // randomUUID needs a secure context; fall back to a v4 UUID by hand.
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

/** Network failures (no HTTP response) are safe to retry with the same key. */
export function isNetworkError(error: unknown): boolean {
  const status = (error as { status?: unknown } | null)?.status
  return status === 'FETCH_ERROR' || status === 'TIMEOUT_ERROR'
}
