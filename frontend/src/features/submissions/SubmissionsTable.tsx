import { Link } from 'react-router'
import type { Submission } from '@/api/types'
import { formatRelative, formatDateTime } from '@/lib/time'
import { formatTimeMs } from '@/lib/verdict'
import { VerdictLabel } from './SubmissionResult'

export function SubmissionsTable({
  items,
  onOpen,
  showProblem = true,
  caption,
}: {
  items: Submission[]
  onOpen: (id: number) => void
  showProblem?: boolean
  caption: string
}) {
  return (
    <div className="table-wrap">
      <table className="table">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">#</th>
            <th scope="col">When</th>
            {showProblem && <th scope="col">Problem</th>}
            <th scope="col">Language</th>
            <th scope="col">Verdict</th>
            <th scope="col" className="num">
              Time
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((s) => (
            <tr key={s.id}>
              <td>
                <button
                  type="button"
                  className="link-button"
                  onClick={() => onOpen(s.id)}
                  aria-label={`View submission ${s.id}`}
                >
                  {s.id}
                </button>
              </td>
              <td className="nowrap">
                <time dateTime={s.createdAt} title={formatDateTime(s.createdAt)}>
                  {formatRelative(s.createdAt)}
                </time>
              </td>
              {showProblem && (
                <td>
                  <Link to={`/problems/${s.problemId}`}>
                    {s.problemLabel}. {s.problemTitle}
                  </Link>
                </td>
              )}
              <td>{s.language}</td>
              <td>
                <VerdictLabel submission={s} />
              </td>
              <td className="num">{formatTimeMs(s.timeMs)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
