import type { FetchBaseQueryError } from '@reduxjs/toolkit/query'
import type { SerializedError } from '@reduxjs/toolkit'
import type { ProblemDetails } from '@/api/types'

type ApiError = FetchBaseQueryError | SerializedError | undefined | unknown

const capitalize = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s)

function problemOf(error: ApiError): ProblemDetails | null {
  if (!error || typeof error !== 'object' || !('status' in error)) return null
  const data = (error as { data?: unknown }).data
  return data && typeof data === 'object' ? (data as ProblemDetails) : null
}

export function statusOf(error: ApiError): number | string | null {
  if (error && typeof error === 'object' && 'status' in error) {
    return (error as { status: number | string }).status
  }
  return null
}

const FALLBACKS: Record<number, string> = {
  400: 'Please check the highlighted fields.',
  401: 'Please log in to continue.',
  403: "You don't have permission to do that.",
  404: 'This page does not exist or is not available yet.',
  409: 'That conflicts with existing data.',
  413: 'That is too large to upload.',
  422: "That isn't allowed right now.",
  503: 'The judge is temporarily unavailable. Please try again shortly.',
}

/** Turns any API or network error into one user-facing sentence. */
export function errorMessage(error: ApiError): string {
  const status = statusOf(error)
  if (status === 'FETCH_ERROR' || status === 'TIMEOUT_ERROR') {
    return "Can't reach the server. Check your connection and try again."
  }
  const problem = problemOf(error)
  if (status === 429) {
    const wait = problem?.retryAfter
    return wait
      ? `Too many requests. Try again in ${wait} second${wait === 1 ? '' : 's'}.`
      : 'Too many requests. Please slow down and try again shortly.'
  }
  const firstField = problem?.errors?.[0]
  if (firstField) return capitalize(firstField.message)
  if (problem?.detail && status !== 500) return problem.detail
  if (typeof status === 'number') {
    if (status >= 500 && status !== 503) return 'The server had a problem. Please try again.'
    if (FALLBACKS[status]) return FALLBACKS[status]
  }
  return 'Something went wrong. Please try again.'
}

/** Field-level validation messages keyed by field name. */
export function fieldErrors(error: ApiError): Record<string, string> {
  const out: Record<string, string> = {}
  for (const e of problemOf(error)?.errors ?? []) {
    if (!out[e.field]) out[e.field] = capitalize(e.message)
  }
  return out
}

export function requestIdOf(error: ApiError): string | null {
  return problemOf(error)?.requestId ?? null
}
