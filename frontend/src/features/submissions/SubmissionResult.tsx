import type { Submission, TestResult } from '@/api/types'
import { Alert, Spinner } from '@/components/ui/Feedback'
import { formatTimeMs, isPending, VERDICTS, verdictText } from '@/lib/verdict'

export function VerdictLabel({ submission }: { submission: Submission }) {
  const v = VERDICTS[submission.status]
  return <span className={`verdict verdict--${v.tone}`}>{verdictText(submission)}</span>
}

function TestDetails({ result }: { result: TestResult }) {
  const v = VERDICTS[result.verdict]
  return (
    <details className="section">
      <summary>
        Sample test {result.position}:{' '}
        <span className={`verdict verdict--${v.tone}`}>{v.label}</span>{' '}
        <span className="muted">({formatTimeMs(result.timeMs)})</span>
      </summary>
      <div className="stack" style={{ marginTop: 8 }}>
        {result.input !== undefined && (
          <div>
            <div className="sample__head">Input</div>
            <pre className="code-block">{result.input}</pre>
          </div>
        )}
        <div className="grid grid--2">
          {result.expectedOutput !== undefined && (
            <div>
              <div className="sample__head">Expected output</div>
              <pre className="code-block">{result.expectedOutput}</pre>
            </div>
          )}
          {result.actualOutput !== undefined && (
            <div>
              <div className="sample__head">Your output</div>
              <pre className="code-block">{result.actualOutput || '(empty)'}</pre>
            </div>
          )}
        </div>
      </div>
    </details>
  )
}

/** Verdict, per-test results and compiler output of one submission. */
export function SubmissionResult({ submission }: { submission: Submission }) {
  const pending = isPending(submission.status)
  const v = VERDICTS[submission.status]
  const results = submission.results ?? []
  const samples = results.filter(
    (r) => r.sample && (r.input !== undefined || r.actualOutput !== undefined),
  )

  return (
    <div className="stack" aria-live="polite">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div className="row">
          {pending && <Spinner size="sm" decorative />}
          <strong className={`verdict verdict--${v.tone}`} data-testid="verdict">
            {verdictText(submission)}
          </strong>
        </div>
        <div className="row muted">
          {submission.totalCount > 0 && (
            <span>
              {submission.passedCount}/{submission.totalCount} tests passed
            </span>
          )}
          {submission.timeMs !== null && <span>· {formatTimeMs(submission.timeMs)}</span>}
        </div>
      </div>

      {results.length > 0 && (
        <ul className="test-list" aria-label="Test results">
          {results.map((r) => {
            const tv = VERDICTS[r.verdict]
            return (
              <li
                key={r.position}
                className={`test-chip test-chip--${tv.tone}`}
                title={`Test ${r.position}: ${tv.label}${r.sample ? ' (sample)' : ''}`}
              >
                <span aria-hidden="true">{tv.short}</span>
                <span className="sr-only">
                  Test {r.position}: {tv.label}
                </span>
              </li>
            )
          })}
        </ul>
      )}

      {submission.compileOutput && (
        <div>
          <div className="sample__head">Compiler output</div>
          <pre className="code-block">{submission.compileOutput}</pre>
        </div>
      )}

      {samples.map((r) => (
        <TestDetails key={r.position} result={r} />
      ))}

      {submission.status === 'INTERNAL_ERROR' && (
        <Alert tone="warning">The judge failed on this submission. It may be rejudged later.</Alert>
      )}
    </div>
  )
}
