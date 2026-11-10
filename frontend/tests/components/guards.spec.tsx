import { screen } from '@testing-library/react'
import { GuestOnly, RequireAdmin, RequireAuth } from '@/components/layout/guards'
import { LocationProbe, mockApi, renderRoutes, user } from './harness'

const routes = [
  {
    element: <RequireAuth />,
    children: [{ path: '/settings', element: <h1>Settings page</h1> }],
  },
  {
    element: <RequireAdmin />,
    children: [{ path: '/admin', element: <h1>Admin page</h1> }],
  },
  {
    element: <GuestOnly />,
    children: [{ path: '/login', element: <LocationProbe /> }],
  },
  { path: '*', element: <LocationProbe /> },
]

describe('route guards', () => {
  it('sends logged-out visitors to login with a redirect back', async () => {
    mockApi({})
    renderRoutes(routes, '/settings?tab=password')
    expect(await screen.findByTestId('location')).toHaveTextContent(
      '/login?redirect=%2Fsettings%3Ftab%3Dpassword',
    )
    expect(screen.queryByText('Settings page')).not.toBeInTheDocument()
  })

  it('lets logged-in users through', async () => {
    mockApi({ 'GET /auth/me': { body: user() } })
    renderRoutes(routes, '/settings')
    expect(await screen.findByRole('heading', { name: 'Settings page' })).toBeInTheDocument()
  })

  it('hides admin pages from regular users', async () => {
    mockApi({ 'GET /auth/me': { body: user() } })
    renderRoutes(routes, '/admin')
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
    expect(screen.queryByText('Admin page')).not.toBeInTheDocument()
  })

  it('shows admin pages to admins', async () => {
    mockApi({ 'GET /auth/me': { body: user({ role: 'ADMIN' }) } })
    renderRoutes(routes, '/admin')
    expect(await screen.findByRole('heading', { name: 'Admin page' })).toBeInTheDocument()
  })

  it('redirects logged-in users away from login', async () => {
    mockApi({ 'GET /auth/me': { body: user() } })
    renderRoutes(routes, '/login?redirect=%2Fleaderboard')
    expect(await screen.findByTestId('location')).toHaveTextContent(/^\/leaderboard$/)
  })

  it('offers a retry when the session check fails', async () => {
    mockApi({ 'GET /auth/me': { status: 500, body: { status: 500 } } })
    renderRoutes(routes, '/settings')
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })
})
