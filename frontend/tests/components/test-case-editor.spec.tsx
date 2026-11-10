import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { TestCase, TestCaseInput } from '@/api/types'
import { TestCaseEditor } from '@/features/admin/TestCaseEditor'
import { mockApi, renderPage } from './harness'

const existing: TestCase[] = [
  { id: 2, position: 2, input: '2 2', expectedOutput: '4', sample: false },
  { id: 1, position: 1, input: '1 2', expectedOutput: '3', sample: true },
]

function setup() {
  return mockApi({
    'GET /admin/problems/5/tests': { body: existing },
    'PUT /admin/problems/5/tests': (c) => ({
      body: (c.body as TestCaseInput[]).map((t, i) => ({ ...t, id: 10 + i, position: i + 1 })),
    }),
  })
}

describe('TestCaseEditor', () => {
  it('loads tests in position order', async () => {
    setup()
    renderPage(<TestCaseEditor problemId={5} />)
    expect(await screen.findByLabelText('Test 1 input')).toHaveValue('1 2')
    expect(screen.getByLabelText('Test 2 input')).toHaveValue('2 2')
    expect(screen.getByRole('button', { name: 'Save tests' })).toBeDisabled()
  })

  it('adds, removes, reorders and toggles samples, then saves the whole set', async () => {
    const api = setup()
    renderPage(<TestCaseEditor problemId={5} />)
    await screen.findByLabelText('Test 1 input')

    await userEvent.click(screen.getByRole('button', { name: 'Add test' }))
    await userEvent.type(screen.getByLabelText('Test 3 input'), '5 5')
    await userEvent.type(screen.getByLabelText('Test 3 expected output'), '10')
    await userEvent.click(screen.getByRole('button', { name: 'Remove test 1' }))
    // Old test 2 is now test 1; move the new test above it.
    await userEvent.click(screen.getByRole('button', { name: 'Move test 2 up' }))
    const items = within(screen.getByRole('list', { name: 'Tests' })).getAllByRole('listitem')
    await userEvent.click(within(items[0]).getByLabelText('Sample'))
    expect(screen.getByText(/unsaved changes/)).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Save tests' }))
    await waitFor(() => expect(api.callsTo('PUT', '/admin/problems/5/tests')).toHaveLength(1))
    expect(api.callsTo('PUT', '/admin/problems/5/tests')[0].body).toEqual([
      { input: '5 5', expectedOutput: '10', sample: true },
      { input: '2 2', expectedOutput: '4', sample: false },
    ])
    await waitFor(() => expect(screen.queryByText(/unsaved changes/)).not.toBeInTheDocument())
    expect(screen.getByRole('button', { name: 'Save tests' })).toBeDisabled()
  })

  it('refuses to save an empty set', async () => {
    const api = setup()
    renderPage(<TestCaseEditor problemId={5} />)
    await screen.findByLabelText('Test 1 input')
    await userEvent.click(screen.getByRole('button', { name: 'Remove test 1' }))
    await userEvent.click(screen.getByRole('button', { name: 'Remove test 1' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save tests' }))
    expect(await screen.findByText('Add at least one test.')).toBeInTheDocument()
    expect(api.callsTo('PUT', '/admin/problems/5/tests')).toHaveLength(0)
  })
})
