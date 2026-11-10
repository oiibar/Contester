import {
  type BaseQueryFn,
  type FetchArgs,
  type FetchBaseQueryError,
  createApi,
  fetchBaseQuery,
} from '@reduxjs/toolkit/query/react'
import { CSRF_HEADER, csrfToken, isCsrfFailure, isMutation } from '@/lib/csrf'

export const API_BASE = '/api/v1'

const origin = () => (typeof window === 'undefined' ? 'http://localhost' : window.location.origin)

const rawBaseQuery = fetchBaseQuery({
  baseUrl: `${origin()}${API_BASE}`,
  credentials: 'include',
  // Resolve fetch at call time so tests can replace it.
  fetchFn: (...args) => fetch(...args),
  prepareHeaders: (headers) => {
    headers.set('Accept', 'application/json')
    return headers
  },
})

let csrfBootstrap: Promise<unknown> | null = null

/** Makes sure the XSRF-TOKEN cookie exists (GET /auth/csrf sets it). */
export function ensureCsrfCookie(force = false): Promise<unknown> {
  if (!force && csrfToken()) return Promise.resolve()
  if (!csrfBootstrap || force) {
    csrfBootstrap = fetch(`${origin()}${API_BASE}/auth/csrf`, { credentials: 'include' })
      .catch(() => undefined)
      .finally(() => {
        csrfBootstrap = null
      })
  }
  return csrfBootstrap
}

const withCsrf = (args: string | FetchArgs): string | FetchArgs => {
  if (typeof args === 'string' || !isMutation(args.method)) return args
  const token = csrfToken()
  const headers = new Headers(args.headers as HeadersInit | undefined)
  if (token) headers.set(CSRF_HEADER, token)
  return { ...args, headers }
}

/**
 * Adds the CSRF header to state-changing requests, refreshes the token and
 * retries once when the API rejects it, and exposes Retry-After on 429s.
 */
export const baseQuery: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (
  args,
  api,
  extra,
) => {
  const mutating = typeof args !== 'string' && isMutation(args.method)
  if (mutating) await ensureCsrfCookie()
  let result = await rawBaseQuery(withCsrf(args), api, extra)
  if (mutating && result.error && isCsrfFailure(result.error.status, result.error.data)) {
    await ensureCsrfCookie(true)
    result = await rawBaseQuery(withCsrf(args), api, extra)
  }
  if (result.error?.status === 429) {
    const header = result.meta?.response?.headers.get('Retry-After')
    const seconds = header ? Number.parseInt(header, 10) : NaN
    const data = (
      result.error.data && typeof result.error.data === 'object' ? result.error.data : {}
    ) as Record<string, unknown>
    result.error = {
      ...result.error,
      data: { ...data, ...(Number.isFinite(seconds) ? { retryAfter: seconds } : {}) },
    } as FetchBaseQueryError
  }
  return result
}

export const api = createApi({
  reducerPath: 'api',
  baseQuery,
  tagTypes: [
    'Me',
    'Contest',
    'Contests',
    'Standings',
    'Problem',
    'Submission',
    'Submissions',
    'Comments',
    'Profile',
    'Leaderboard',
    'AdminContest',
    'AdminProblem',
    'Tests',
  ],
  endpoints: () => ({}),
})
