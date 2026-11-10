import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { Provider } from 'react-redux'
import { createMemoryRouter, RouterProvider, type RouteObject, useLocation } from 'react-router'
import type { CurrentUser } from '@/api/types'
import { makeStore } from '@/app/store'

export interface MockResponse {
  status?: number
  body?: unknown
  headers?: Record<string, string>
}

export interface Call {
  method: string
  path: string
  search: URLSearchParams
  body: unknown
  headers: Headers
}

type Handler = (call: Call) => MockResponse | Promise<MockResponse>

/**
 * Replaces global fetch with a router over "METHOD /path" keys (paths are
 * relative to /api/v1; ":param" segments match anything). Every call is
 * recorded. Unmatched requests get a 404 problem.
 */
export function mockApi(routes: Record<string, Handler | MockResponse>) {
  const calls: Call[] = []
  const table: Record<string, Handler | MockResponse> = {
    'GET /auth/csrf': () => {
      document.cookie = 'XSRF-TOKEN=test-token'
      return { status: 204 }
    },
    'GET /auth/me': { status: 401, body: { status: 401, title: 'Unauthorized' } },
    ...routes,
  }

  const match = (method: string, path: string) => {
    const exact = table[`${method} ${path}`]
    if (exact) return exact
    for (const [key, value] of Object.entries(table)) {
      const [m, pattern] = key.split(' ')
      if (m !== method) continue
      const a = pattern.split('/')
      const b = path.split('/')
      if (a.length === b.length && a.every((seg, i) => seg.startsWith(':') || seg === b[i])) {
        return value
      }
    }
    return undefined
  }

  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = input instanceof Request ? input : new Request(String(input), init)
    const url = new URL(request.url)
    const path = url.pathname.replace(/^\/api\/v1/, '')
    const text = await request.text()
    const call: Call = {
      method: request.method,
      path,
      search: url.searchParams,
      body: text ? JSON.parse(text) : undefined,
      headers: request.headers,
    }
    calls.push(call)
    const route = match(request.method, path)
    const res: MockResponse = !route
      ? { status: 404, body: { status: 404, title: 'Not Found', detail: `No mock for ${path}` } }
      : typeof route === 'function'
        ? await route(call)
        : route
    const status = res.status ?? 200
    return new Response(
      status === 204 || res.body === undefined ? null : JSON.stringify(res.body),
      {
        status,
        headers: { 'Content-Type': 'application/json', ...res.headers },
      },
    )
  })

  vi.stubGlobal('fetch', fetchMock)
  return {
    calls,
    fetchMock,
    callsTo: (method: string, path: string) =>
      calls.filter((c) => c.method === method && c.path === path),
  }
}

export function LocationProbe() {
  const location = useLocation()
  return <output data-testid="location">{location.pathname + location.search}</output>
}

/** Renders routes in a memory router with a fresh store. */
export function renderRoutes(routes: RouteObject[], initialPath: string) {
  const store = makeStore()
  const router = createMemoryRouter(routes, { initialEntries: [initialPath] })
  const result = render(
    <Provider store={store}>
      <RouterProvider router={router} />
    </Provider>,
  )
  return { ...result, store, router }
}

/** Renders one element at `path` (matched against `pattern`). */
export function renderPage(element: ReactNode, path = '/', pattern = path) {
  return renderRoutes(
    [
      { path: pattern, element },
      { path: '*', element: <LocationProbe /> },
    ],
    path,
  )
}

export const user = (overrides: Partial<CurrentUser> = {}): CurrentUser => ({
  id: 1,
  email: 'ada@example.com',
  username: 'ada',
  role: 'USER',
  firstName: null,
  lastName: null,
  bio: null,
  country: null,
  emailVerified: true,
  createdAt: '2026-01-01T00:00:00Z',
  ...overrides,
})

export const page = <T,>(
  items: T[],
  extra: Partial<{ page: number; totalPages: number }> = {},
) => ({
  items,
  page: 0,
  size: 20,
  totalItems: items.length,
  totalPages: items.length ? 1 : 0,
  ...extra,
})
