import { Link, useParams, useSearchParams } from 'react-router'
import { useContestQuery, useStandingsQuery } from '@/api/endpoints'
import { useSession } from '@/features/auth/session'
import { Countdown } from '@/features/contests/ContestCard'
import { countryFlag, countryName } from '@/lib/countries'
import { errorMessage, statusOf } from '@/lib/errors'
import { usePageTitle } from '@/lib/hooks'
import { cellLabel, cellText, minuteText } from '@/lib/standings'
import { EmptyState, ErrorState, LoadingBlock } from '@/components/ui/Feedback'
import { Pagination } from '@/components/ui/Pagination'
import { buttonClass } from '@/components/ui/buttonClass'
import { NotFoundPage } from '@/pages/NotFoundPage'

export default function StandingsPage() {
  const id = Number(useParams().id)
  const valid = Number.isInteger(id) && id > 0
  const [params, setParams] = useSearchParams()
  const page = Math.max(0, Number(params.get('page') ?? '0') || 0)
  const { user } = useSession()
  const contest = useContestQuery(id, { skip: !valid })
  const { data, error, isLoading, isError, isFetching, refetch } = useStandingsQuery(
    { contestId: id, page },
    { skip: !valid, pollingInterval: contest.data?.status === 'ONGOING' ? 30_000 : 0 },
  )
  usePageTitle(contest.data ? `Standings · ${contest.data.title}` : 'Standings')

  if (!valid || statusOf(contest.error) === 404) return <NotFoundPage />

  const header = (
    <>
      <nav aria-label="Breadcrumb">
        <ol className="breadcrumbs">
          <li>
            <Link to="/contests">Contests</Link>
          </li>
          <li>
            <Link to={`/contests/${id}`}>{contest.data?.title ?? 'Contest'}</Link>
          </li>
          <li aria-current="page">Standings</li>
        </ol>
      </nav>
      <div className="page-header">
        <div>
          <h1>Standings</h1>
          {contest.data && (
            <p>
              {contest.data.title} ·{' '}
              <Countdown startsAt={contest.data.startsAt} endsAt={contest.data.endsAt} />
            </p>
          )}
        </div>
      </div>
    </>
  )

  // Standings exist only once the contest has started.
  if (contest.data?.status === 'UPCOMING' || (isError && statusOf(error) === 422)) {
    return (
      <>
        {header}
        <EmptyState
          title="The contest hasn't started yet"
          icon="⏳"
          action={
            <Link className={buttonClass('secondary')} to={`/contests/${id}`}>
              Back to contest
            </Link>
          }
        >
          <p>Standings appear as soon as the contest begins.</p>
        </EmptyState>
      </>
    )
  }

  let body
  if (isLoading) body = <LoadingBlock label="Loading standings" lines={8} />
  else if (isError || !data)
    body = <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />
  else if (data.rows.items.length === 0)
    body = (
      <EmptyState title="No participants yet" icon="🏆">
        <p>Registered participants and everyone who submits appear here.</p>
      </EmptyState>
    )
  else
    body = (
      <>
        <div className="card card--flush" aria-busy={isFetching}>
          <div className="table-wrap">
            <table className="table standings">
              <caption className="sr-only">Contest standings</caption>
              <thead>
                <tr>
                  <th scope="col" className="num">
                    Rank
                  </th>
                  <th scope="col">User</th>
                  <th scope="col" className="num">
                    Points
                  </th>
                  <th scope="col" className="num">
                    Penalty
                  </th>
                  {data.problems.map((p) => (
                    <th key={p.id} scope="col" className="center">
                      <Link to={`/problems/${p.id}`} title={`${p.points} points`}>
                        {p.label}
                      </Link>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.rows.items.map((r) => {
                  const me = user?.username === r.username
                  return (
                    <tr
                      key={r.username}
                      className={me ? 'is-me' : undefined}
                      aria-current={me ? 'true' : undefined}
                    >
                      <td className="num">{r.rank}</td>
                      <td>
                        {/* Flag and "(you)" inside the link, so the cell has no plain text
                            next to it that the link would need to stand out from. */}
                        <Link to={`/users/${r.username}`}>
                          {r.country && (
                            <span title={countryName(r.country)} aria-hidden="true">
                              {countryFlag(r.country)}{' '}
                            </span>
                          )}
                          {r.username}
                          {me && <span className="sr-only"> (you)</span>}
                        </Link>
                      </td>
                      <td className="num">
                        <strong>{r.points}</strong>
                      </td>
                      <td className="num">{r.penaltyMinutes}</td>
                      {data.problems.map((p) => {
                        const cell = r.problems.find((c) => c.problemId === p.id)
                        const cls = cell?.solved
                          ? 'cell cell--solved'
                          : cell?.attempts
                            ? 'cell cell--failed'
                            : 'cell'
                        return (
                          <td key={p.id} className={cls}>
                            <span aria-hidden="true">{cellText(cell)}</span>
                            {cell?.solved && (
                              <small aria-hidden="true">{minuteText(cell.solvedAtMinute)}</small>
                            )}
                            <span className="sr-only">{cellLabel(cell, p.label)}</span>
                          </td>
                        )
                      })}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
        <Pagination
          page={data.rows.page}
          totalPages={data.rows.totalPages}
          onChange={(p) => setParams(p ? { page: String(p) } : {})}
          label="Standings pages"
        />
      </>
    )

  return (
    <>
      {header}
      {body}
    </>
  )
}
