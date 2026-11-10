import { act, fireEvent, screen, waitFor } from '@testing-library/react'
import type { LanguageInfo, ProblemDetail, Submission } from '@/api/types'
import ProblemPage from '@/pages/ProblemPage'
import { mockApi, renderPage, user } from './harness'

// Monaco can't run in jsdom; a textarea stands in for it.
vi.mock('@/features/editor/CodeEditor', () => ({
  default: (props: { value: string; onChange: (v: string) => void; label: string }) => (
    <textarea
      aria-label={props.label}
      value={props.value}
      onChange={(e) => props.onChange(e.target.value)}
    />
  ),
}))

const problem: ProblemDetail = {
  id: 7,
  contestId: 3,
  contestTitle: 'Autumn Cup',
  contestStatus: 'ONGOING',
  label: 'A',
  title: 'Sum',
  points: 100,
  difficulty: 'EASY',
  statement: 'Add **two** numbers.',
  inputSpec: 'Two integers.',
  outputSpec: 'Their sum.',
  timeLimitMs: 1000,
  memoryLimitMb: 256,
  samples: [{ input: '1 2\n', output: '3\n' }],
  solved: false,
}

const languages: LanguageInfo[] = [
  {
    id: 'python',
    name: 'Python',
    version: '3.12',
    monaco: 'python',
    template: 'print()\n',
  },
  { id: 'cpp', name: 'C++', version: '17', monaco: 'cpp', template: 'int main() {}\n' },
]

const submission = (extra: Partial<Submission>): Submission => ({
  id: 99,
  problemId: 7,
  problemLabel: 'A',
  problemTitle: 'Sum',
  contestId: 3,
  username: 'ada',
  language: 'python',
  status: 'QUEUED',
  passedCount: 0,
  totalCount: 0,
  failedTest: null,
  timeMs: null,
  compileOutput: null,
  inContest: true,
  createdAt: new Date().toISOString(),
  judgedAt: null,
  ...extra,
})

function setup(polls: Partial<Submission>[]) {
  let poll = 0
  return mockApi({
    'GET /auth/me': { body: user() },
    'GET /problems/7': { body: problem },
    'GET /languages': { body: languages },
    'POST /problems/7/submissions': { status: 202, body: submission({}) },
    'GET /submissions/99': () => ({ body: submission(polls[Math.min(poll++, polls.length - 1)]) }),
  })
}

/**
 * Testing Library only recognises Jest's fake timers; without this shim its
 * async utilities wait on a faked setTimeout(0) forever.
 */
function useFakeTimers() {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  vi.stubGlobal('jest', { advanceTimersByTime: (ms: number) => vi.advanceTimersByTime(ms) })
}

describe('ProblemPage submit flow', () => {
  it('submits, polls until a final verdict and shows the results', async () => {
    const api = setup([
      { status: 'RUNNING', passedCount: 1, totalCount: 3 },
      {
        status: 'ACCEPTED',
        passedCount: 3,
        totalCount: 3,
        timeMs: 31,
        judgedAt: new Date().toISOString(),
        results: [
          {
            position: 1,
            sample: true,
            verdict: 'ACCEPTED',
            timeMs: 12,
            input: '1 2\n',
            expectedOutput: '3\n',
            actualOutput: '3\n',
          },
          { position: 2, sample: false, verdict: 'ACCEPTED', timeMs: 31 },
          { position: 3, sample: false, verdict: 'ACCEPTED', timeMs: 20 },
        ],
      },
    ])
    renderPage(<ProblemPage />, '/problems/7', '/problems/:id')

    const editor = await screen.findByLabelText('Source code (Python)')
    expect(editor).toHaveValue('print()\n')
    // Custom input is prefilled with the first example.
    expect(screen.getByLabelText('Custom input')).toHaveValue('1 2\n')
    fireEvent.change(editor, {
      target: { value: 'a, b = map(int, input().split())\nprint(a + b)' },
    })
    // Fake only the poller's clock, after the lazy editor has mounted.
    useFakeTimers()
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }))

    expect(await screen.findByTestId('verdict')).toHaveTextContent('In queue')
    const [post] = api.callsTo('POST', '/problems/7/submissions')
    expect(post.body).toMatchObject({
      language: 'python',
      sourceCode: 'a, b = map(int, input().split())\nprint(a + b)',
    })
    expect((post.body as { clientRequestId: string }).clientRequestId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4/,
    )
    expect(api.callsTo('GET', '/submissions/99')).toHaveLength(0)

    // First poll after 1 s: still running.
    await act(() => vi.advanceTimersByTimeAsync(1000))
    await waitFor(() =>
      expect(screen.getByTestId('verdict')).toHaveTextContent('Running tests (1/3)'),
    )
    // Next poll after another second: accepted.
    await act(() => vi.advanceTimersByTimeAsync(1000))
    await waitFor(() => expect(screen.getByTestId('verdict')).toHaveTextContent('Accepted'))
    expect(screen.getByText('3/3 tests passed')).toBeInTheDocument()
    expect(screen.getByText('Sample test 1:')).toBeInTheDocument()

    // Final verdict: polling stops.
    await act(() => vi.advanceTimersByTimeAsync(10_000))
    expect(api.callsTo('GET', '/submissions/99')).toHaveLength(2)
  })

  it('uses a fresh request id per click and reuses it on a network retry', async () => {
    let attempt = 0
    const api = mockApi({
      'GET /auth/me': { body: user() },
      'GET /problems/7': { body: problem },
      'GET /languages': { body: languages },
      'POST /problems/7/submissions': () => {
        attempt += 1
        if (attempt === 1) throw new TypeError('Failed to fetch')
        return {
          status: 202,
          body: submission({ status: 'COMPILATION_ERROR', compileOutput: 'SyntaxError' }),
        }
      },
    })
    renderPage(<ProblemPage />, '/problems/7', '/problems/:id')
    await screen.findByLabelText('Source code (Python)')

    fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
    expect(await screen.findByText(/Can't reach the server/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByTestId('verdict')).toHaveTextContent('Compilation error')
    expect(screen.getByText('SyntaxError')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
    await waitFor(() => expect(api.callsTo('POST', '/problems/7/submissions')).toHaveLength(3))
    const ids = api
      .callsTo('POST', '/problems/7/submissions')
      .map((c) => (c.body as { clientRequestId: string }).clientRequestId)
    expect(ids[1]).toBe(ids[0])
    expect(ids[2]).not.toBe(ids[0])
  })

  it('runs on custom input with Ctrl+Enter', async () => {
    const api = mockApi({
      'GET /auth/me': { body: user() },
      'GET /problems/7': { body: problem },
      'GET /languages': { body: languages },
      'POST /problems/7/run': {
        body: {
          status: 'OK',
          stdout: '3\n',
          stderr: '',
          compileOutput: null,
          exitCode: 0,
          timeMs: 15,
        },
      },
    })
    renderPage(<ProblemPage />, '/problems/7', '/problems/:id')
    const input = await screen.findByLabelText('Custom input')
    await screen.findByLabelText('Source code (Python)')
    fireEvent.keyDown(input, { key: 'Enter', ctrlKey: true })
    expect(await screen.findByTestId('run-status')).toHaveTextContent('Finished')
    expect(screen.getByTestId('run-stdout')).toHaveTextContent('3')
    expect(api.callsTo('POST', '/problems/7/run')[0].body).toEqual({
      language: 'python',
      sourceCode: 'print()\n',
      input: '1 2\n',
    })
  })

  it('keeps drafts per language', async () => {
    localStorage.setItem('contester:draft:7:cpp', 'int main() { return 0; }')
    mockApi({
      'GET /auth/me': { body: user() },
      'GET /problems/7': { body: problem },
      'GET /languages': { body: languages },
    })
    renderPage(<ProblemPage />, '/problems/7', '/problems/:id')
    const select = await screen.findByLabelText('Language')
    fireEvent.change(await screen.findByLabelText('Source code (Python)'), {
      target: { value: 'print(42)' },
    })
    fireEvent.change(select, { target: { value: 'cpp' } })
    expect(await screen.findByLabelText('Source code (C++)')).toHaveValue(
      'int main() { return 0; }',
    )
    expect(localStorage.getItem('contester:draft:7:python')).toBe('print(42)')
    expect(localStorage.getItem('contester:language')).toBe('cpp')
  })
})
