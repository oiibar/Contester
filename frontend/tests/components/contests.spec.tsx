import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ContestSummary } from '@/api/types'
import ContestsPage from '@/pages/contests/ContestsPage'
import { mockApi, page, renderPage } from './harness'

const contest = (id: number, extra: Partial<ContestSummary> = {}): ContestSummary => ({
  id,
  title: `Round ${id}`,
  startsAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
  endsAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
  status: 'ONGOING',
  problemCount: 5,
  participantCount: 12,
  registered: false,
  ...extra,
})

describe('ContestsPage', () => {
  it('shows skeletons, then contest cards for the selected tab', async () => {
    const api = mockApi({
      'GET /contests': { body: page([contest(1, { registered: true }), contest(2)]) },
    })
    renderPage(<ContestsPage />, '/contests', '/contests')

    expect(screen.getByRole('status')).toHaveTextContent('Loading contests')
    const first = (await screen.findByRole('link', { name: 'Round 1' })).closest('article')!
    expect(within(first).getByText('Registered')).toBeInTheDocument()
    expect(within(first).getByText('Live')).toBeInTheDocument()
    expect(within(first).getByText(/Ends in/)).toBeInTheDocument()
    expect(within(first).getByText('2 h')).toBeInTheDocument()
    expect(within(first).getByText(/12 participants · 5 problems/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Round 2' })).toHaveAttribute('href', '/contests/2')
    expect(screen.getByRole('link', { name: 'Ongoing' })).toHaveAttribute('aria-current', 'page')

    const [call] = api.callsTo('GET', '/contests')
    expect(call.search.get('status')).toBe('ONGOING')
    expect(call.search.get('page')).toBe('0')
  })

  it('maps the status query param and sends the search term', async () => {
    const api = mockApi({ 'GET /contests': { body: page([]) } })
    renderPage(<ContestsPage />, '/contests?status=upcoming&q=spring', '/contests')
    expect(await screen.findByText('No contests match “spring”')).toBeInTheDocument()
    const [call] = api.callsTo('GET', '/contests')
    expect(call.search.get('status')).toBe('UPCOMING')
    expect(call.search.get('q')).toBe('spring')
  })

  it('shows a tab-specific empty state', async () => {
    mockApi({ 'GET /contests': { body: page([]) } })
    renderPage(<ContestsPage />, '/contests?status=past', '/contests')
    expect(await screen.findByText('No past contests')).toBeInTheDocument()
  })

  it('shows an error with a working retry', async () => {
    let fail = true
    mockApi({
      'GET /contests': () =>
        fail ? { status: 503, body: { status: 503 } } : { body: page([contest(3)]) },
    })
    renderPage(<ContestsPage />, '/contests', '/contests')

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(/judge is temporarily unavailable/)
    fail = false
    await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('link', { name: 'Round 3' })).toBeInTheDocument()
  })

  it('paginates through the URL', async () => {
    const api = mockApi({
      'GET /contests': (c) => ({
        body: page([contest(Number(c.search.get('page')) + 10)], {
          page: Number(c.search.get('page')),
          totalPages: 2,
        }),
      }),
    })
    renderPage(<ContestsPage />, '/contests', '/contests')
    await screen.findByRole('link', { name: 'Round 10' })
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(await screen.findByRole('link', { name: 'Round 11' })).toBeInTheDocument()
    expect(screen.getByText('Page 2 of 2')).toBeInTheDocument()
    expect(api.callsTo('GET', '/contests').map((c) => c.search.get('page'))).toEqual(['0', '1'])
  })
})
