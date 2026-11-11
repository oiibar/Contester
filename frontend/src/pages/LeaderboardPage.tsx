import { Link, useSearchParams } from 'react-router'
import { useLeaderboardQuery } from '@/api/endpoints'
import { useSession } from '@/features/auth/session'
import { COUNTRY_OPTIONS, countryFlag, countryName } from '@/lib/countries'
import { errorMessage } from '@/lib/errors'
import { usePageTitle } from '@/lib/hooks'
import { Button } from '@/components/ui/Button'
import { EmptyState, ErrorState, LoadingBlock } from '@/components/ui/Feedback'
import { SelectField } from '@/components/ui/Field'
import { Pagination } from '@/components/ui/Pagination'

export default function LeaderboardPage() {
  usePageTitle('Leaderboard')
  const { user } = useSession()
  const [params, setParams] = useSearchParams()
  const country = params.get('country')?.toUpperCase() || undefined
  const page = Math.max(0, Number(params.get('page') ?? '0') || 0)
  const { data, error, isLoading, isError, isFetching, refetch } = useLeaderboardQuery({
    page,
    country,
  })

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Leaderboard</h1>
          <p>
            Global points: the sum of points of every distinct problem solved, in or after a
            contest.
          </p>
        </div>
      </div>
      <div className="toolbar" style={{ justifyContent: 'flex-start' }}>
        <SelectField
          label="Country"
          value={country ?? ''}
          placeholder="All countries"
          options={COUNTRY_OPTIONS}
          onChange={(e) => setParams(e.target.value ? { country: e.target.value } : {})}
        />
      </div>

      {isLoading ? (
        <LoadingBlock label="Loading leaderboard" lines={8} />
      ) : isError || !data ? (
        <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />
      ) : data.items.length === 0 ? (
        <EmptyState
          title={
            country ? `Nobody from ${countryName(country)} is ranked yet` : 'Nobody is ranked yet'
          }
          icon="🏆"
          action={
            country ? (
              <Button variant="secondary" onClick={() => setParams({})}>
                Show all countries
              </Button>
            ) : undefined
          }
        >
          <p>Solve a problem to appear on the leaderboard.</p>
        </EmptyState>
      ) : (
        <>
          <div className="card card--flush" aria-busy={isFetching}>
            <div className="table-wrap">
              <table className="table">
                <caption className="sr-only">Global leaderboard</caption>
                <thead>
                  <tr>
                    <th scope="col" className="num" style={{ width: 80 }}>
                      Rank
                    </th>
                    <th scope="col">User</th>
                    <th scope="col">Country</th>
                    <th scope="col" className="num">
                      Solved
                    </th>
                    <th scope="col" className="num">
                      Points
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((r) => {
                    const me = user?.username === r.username
                    return (
                      <tr
                        key={r.username}
                        className={me ? 'is-me' : undefined}
                        aria-current={me ? 'true' : undefined}
                      >
                        <td className="num">{r.rank}</td>
                        <td>
                          <Link to={`/users/${r.username}`}>{r.username}</Link>
                          {me && <span className="muted"> (you)</span>}
                        </td>
                        <td>
                          {r.country ? (
                            <>
                              <span aria-hidden="true">{countryFlag(r.country)} </span>
                              {countryName(r.country)}
                            </>
                          ) : (
                            <span className="muted">—</span>
                          )}
                        </td>
                        <td className="num">{r.solved}</td>
                        <td className="num">
                          <strong>{r.points}</strong>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
          <Pagination
            page={data.page}
            totalPages={data.totalPages}
            onChange={(p) => {
              const next = new URLSearchParams(params)
              if (p) next.set('page', String(p))
              else next.delete('page')
              setParams(next)
            }}
            label="Leaderboard pages"
          />
        </>
      )}
    </>
  )
}
