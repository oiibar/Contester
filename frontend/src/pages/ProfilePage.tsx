import { Link, useParams } from 'react-router'
import { useActivityQuery, useProfileQuery } from '@/api/endpoints'
import { useSession } from '@/features/auth/session'
import { countryFlag, countryName } from '@/lib/countries'
import { errorMessage, statusOf } from '@/lib/errors'
import { usePageTitle } from '@/lib/hooks'
import { formatDate, formatDateTime, formatRelative } from '@/lib/time'
import { EmptyState, ErrorState, LoadingBlock, Skeleton } from '@/components/ui/Feedback'
import { buttonClass } from '@/components/ui/buttonClass'
import { NotFoundPage } from './NotFoundPage'

/** The contract doesn't fix the unit: accept both a 0–1 ratio and a percentage. */
function acceptance(rate: number | null): string {
  if (rate === null) return '—'
  return `${Math.round(rate <= 1 ? rate * 100 : rate)}%`
}

function Activity({ username }: { username: string }) {
  const { data, error, isLoading, isError, refetch } = useActivityQuery({ username, limit: 10 })
  if (isLoading) return <LoadingBlock label="Loading activity" lines={3} />
  if (isError || !data)
    return <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />
  if (data.length === 0)
    return (
      <EmptyState title="No solved problems yet" icon="🌱">
        <p>Accepted solutions show up here.</p>
      </EmptyState>
    )
  return (
    <ul className="activity">
      {data.map((a) => (
        <li key={`${a.problemId}-${a.solvedAt}`}>
          <span>
            Solved <Link to={`/problems/${a.problemId}`}>{a.problemTitle}</Link>{' '}
            <span className="muted">
              in <Link to={`/contests/${a.contestId}`}>{a.contestTitle}</Link>
            </span>
          </span>
          <time className="muted" dateTime={a.solvedAt} title={formatDateTime(a.solvedAt)}>
            {formatRelative(a.solvedAt)}
          </time>
        </li>
      ))}
    </ul>
  )
}

export default function ProfilePage() {
  const username = useParams().username ?? ''
  const { user } = useSession()
  const { data, error, isLoading, isError, refetch } = useProfileQuery(username, {
    skip: !username,
  })
  usePageTitle(data?.username ?? username)

  if (!username || statusOf(error) === 404) return <NotFoundPage />
  if (isLoading)
    return (
      <div aria-busy="true">
        <span role="status" className="sr-only">
          Loading profile
        </span>
        <Skeleton className="skeleton--title" />
        <div style={{ height: 24 }} />
        <Skeleton lines={4} className="skeleton--row" />
      </div>
    )
  if (isError || !data)
    return <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />

  const own = user?.username.toLowerCase() === data.username.toLowerCase()
  const fullName = [data.firstName, data.lastName].filter(Boolean).join(' ')
  const s = data.stats
  const stats = [
    { label: 'Global rank', value: s.rank ? `#${s.rank}` : '—' },
    { label: 'Points', value: s.points },
    { label: 'Solved', value: s.solved },
    { label: 'Contests', value: s.contests },
    { label: 'Submissions', value: s.submissions },
    {
      label: 'Acceptance',
      value: acceptance(s.acceptanceRate),
    },
  ]

  return (
    <>
      <div className="profile-head">
        <span className="avatar avatar--lg" aria-hidden="true">
          {data.username.slice(0, 2)}
        </span>
        <div>
          <h1>{data.username}</h1>
          <p className="muted" style={{ margin: 0 }}>
            {fullName && <>{fullName} · </>}
            {data.country && (
              <>
                <span aria-hidden="true">{countryFlag(data.country)} </span>
                {countryName(data.country)} ·{' '}
              </>
            )}
            Joined {formatDate(data.createdAt)}
          </p>
        </div>
        {own && (
          <div className="profile-head__actions">
            <Link className={buttonClass('secondary')} to="/settings">
              Edit profile
            </Link>
          </div>
        )}
      </div>

      {data.bio && (
        <div className="card section">
          <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{data.bio}</p>
        </div>
      )}

      <section className="section" aria-label="Statistics">
        <dl className="grid grid--stats" style={{ margin: 0 }}>
          {stats.map((st) => (
            <div key={st.label} className="card stat">
              <dt className="stat__label">{st.label}</dt>
              <dd className="stat__value" style={{ margin: 0 }}>
                {st.value}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="card" aria-labelledby="activity-heading">
        <h2 id="activity-heading" className="card__title">
          Recent activity
        </h2>
        <Activity username={data.username} />
      </section>
    </>
  )
}
