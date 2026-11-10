import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import LoginPage from '@/pages/auth/LoginPage'
import { LocationProbe, mockApi, renderRoutes, user } from './harness'

function renderLogin(path = '/login') {
  return renderRoutes(
    [
      { path: '/login', element: <LoginPage /> },
      { path: '*', element: <LocationProbe /> },
    ],
    path,
  )
}

describe('LoginPage', () => {
  it('validates before calling the API', async () => {
    const api = mockApi({})
    renderLogin()
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))

    const email = screen.getByLabelText('E-mail')
    expect(email).toHaveAttribute('aria-invalid', 'true')
    expect(email).toHaveAccessibleDescription(/e-mail/i)
    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription('Enter your password.')

    await userEvent.type(email, 'not-an-email')
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))
    expect(email).toHaveAttribute('aria-invalid', 'true')
    expect(api.callsTo('POST', '/auth/login')).toHaveLength(0)
  })

  it('logs in with the CSRF header and follows a safe redirect', async () => {
    const api = mockApi({ 'POST /auth/login': { body: user() } })
    renderLogin('/login?redirect=%2Fproblems%2F7')

    await userEvent.type(screen.getByLabelText('E-mail'), ' ada@example.com ')
    await userEvent.type(screen.getByLabelText('Password'), 'secret123')
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/problems/7'))
    const [call] = api.callsTo('POST', '/auth/login')
    expect(call.body).toEqual({ email: 'ada@example.com', password: 'secret123' })
    expect(call.headers.get('X-XSRF-TOKEN')).toBe('test-token')
    // The cookie was missing, so the client fetched it first.
    expect(api.callsTo('GET', '/auth/csrf')).toHaveLength(1)
  })

  it('ignores an off-site redirect', async () => {
    mockApi({ 'POST /auth/login': { body: user() } })
    renderLogin('/login?redirect=%2F%2Fevil.example')
    await userEvent.type(screen.getByLabelText('E-mail'), 'ada@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 'secret123')
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(/^\/contests$/))
  })

  it('shows wrong credentials', async () => {
    mockApi({ 'POST /auth/login': { status: 401, body: { status: 401, title: 'Unauthorized' } } })
    renderLogin()
    await userEvent.type(screen.getByLabelText('E-mail'), 'ada@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 'wrong-pass1')
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Wrong e-mail or password.')
  })

  it('retries once with a fresh token after a CSRF 403', async () => {
    document.cookie = 'XSRF-TOKEN=stale'
    let attempts = 0
    const api = mockApi({
      'POST /auth/login': () => {
        attempts += 1
        return attempts === 1
          ? { status: 403, body: { status: 403, detail: 'Invalid CSRF token' } }
          : { body: user() }
      },
    })
    renderLogin()
    await userEvent.type(screen.getByLabelText('E-mail'), 'ada@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 'secret123')
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/contests'))
    const logins = api.callsTo('POST', '/auth/login')
    expect(logins.map((c) => c.headers.get('X-XSRF-TOKEN'))).toEqual(['stale', 'test-token'])
  })

  it('reports the Retry-After wait on 429', async () => {
    mockApi({
      'POST /auth/login': {
        status: 429,
        headers: { 'Retry-After': '42' },
        body: { status: 429, title: 'Too Many Requests' },
      },
    })
    renderLogin()
    await userEvent.type(screen.getByLabelText('E-mail'), 'ada@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 'secret123')
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Too many requests. Try again in 42 seconds.',
    )
  })
})
