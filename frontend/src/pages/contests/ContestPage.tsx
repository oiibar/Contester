import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import {
  useContestQuery,
  useRegisterForContestMutation,
  useUnregisterFromContestMutation,
} from '@/api/endpoints'
import type { ContestDetail } from '@/api/types'
import { useSession } from '@/features/auth/session'
import { Countdown, StatusBadge } from '@/features/contests/ContestCard'
import { contestStatus, DIFFICULTY_LABELS } from '@/lib/contest'
import { errorMessage, statusOf } from '@/lib/errors'
import { useNow, usePageTitle } from '@/lib/hooks'
import { loginPath } from '@/lib/redirect'
import { formatDateTime, formatDuration } from '@/lib/time'
import { toast } from '@/lib/toast'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/Dialog'
import { Alert, Badge, EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { Markdown } from '@/components/ui/Markdown'
import { buttonClass } from '@/components/ui/buttonClass'
import { NotFoundPage } from '@/pages/NotFoundPage'

const DIFFICULTY_TONE = { EASY: 'success', MEDIUM: 'warning', HARD: 'danger' } as const

function Registration({ contest }: { contest: ContestDetail }) {
  const { user } = useSession()
  const location = useLocation()
  const status = contestStatus(contest.startsAt, contest.endsAt, useNow(1000))
  const [register, reg] = useRegisterForContestMutation()
  const [unregister, unreg] = useUnregisterFromContestMutation()
  const [confirming, setConfirming] = useState(false)

  if (status === 'ENDED') return null
  if (!user) {
    return (
      <Link className={buttonClass('primary')} to={loginPath(location.pathname)}>
        Log in to register
      </Link>
    )
  }
  if (contest.registered) {
    return (
      <div className="row">
        <Badge tone="success">You are registered</Badge>
        {status === 'UPCOMING' && (
          <>
            <Button variant="ghost" size="sm" onClick={() => setConfirming(true)}>
              Unregister
            </Button>
            <ConfirmDialog
              open={confirming}
              title="Unregister from this contest?"
              description="You can register again any time before the contest ends."
              confirmLabel="Unregister"
              loading={unreg.isLoading}
              onClose={() => setConfirming(false)}
              onConfirm={async () => {
                try {
                  await unregister(contest.id).unwrap()
                  toast.info('You are no longer registered.')
                  setConfirming(false)
                } catch (e) {
                  toast.error(errorMessage(e))
                }
              }}
            />
          </>
        )}
      </div>
    )
  }
  return (
    <Button
      loading={reg.isLoading}
      onClick={async () => {
        try {
          await register(contest.id).unwrap()
          toast.success(`Registered for ${contest.title}.`)
        } catch (e) {
          toast.error(errorMessage(e))
        }
      }}
    >
      Register
    </Button>
  )
}

function ProblemsTable({ contest }: { contest: ContestDetail }) {
  const { user } = useSession()
  return (
    <div className="card card--flush">
      <div className="table-wrap">
        <table className="table">
          <caption className="sr-only">Problems</caption>
          <thead>
            <tr>
              <th scope="col" style={{ width: 56 }}>
                #
              </th>
              <th scope="col">Problem</th>
              <th scope="col">Difficulty</th>
              <th scope="col" className="num">
                Points
              </th>
              {user && (
                <th scope="col" className="center">
                  Status
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {contest.problems.map((p) => (
              <tr key={p.id}>
                <td>
                  <strong>{p.label}</strong>
                </td>
                <td>
                  <Link to={`/problems/${p.id}`}>{p.title}</Link>
                </td>
                <td>
                  <Badge tone={DIFFICULTY_TONE[p.difficulty]}>
                    {DIFFICULTY_LABELS[p.difficulty]}
                  </Badge>
                </td>
                <td className="num">{p.points}</td>
                {user && (
                  <td className="center">
                    {p.solved ? (
                      <span className="mark mark--solved">
                        <span aria-hidden="true">✓</span>
                        <span className="sr-only">Solved</span>
                      </span>
                    ) : p.attempted ? (
                      <span className="mark mark--attempted">
                        <span aria-hidden="true">✗</span>
                        <span className="sr-only">Attempted</span>
                      </span>
                    ) : (
                      <span className="sr-only">Not attempted</span>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default function ContestPage() {
  const id = Number(useParams().id)
  const valid = Number.isInteger(id) && id > 0
  const { data, error, isLoading, isError, refetch } = useContestQuery(id, { skip: !valid })
  usePageTitle(data?.title ?? 'Contest')
  const now = useNow(1000)
  const status = data ? contestStatus(data.startsAt, data.endsAt, now) : null

  // Problems are hidden before the start: refetch the moment it begins.
  const previous = useRef(status)
  useEffect(() => {
    if (previous.current === 'UPCOMING' && status === 'ONGOING') void refetch()
    previous.current = status
  }, [status, refetch])

  if (!valid || statusOf(error) === 404) return <NotFoundPage />
  if (isLoading) {
    return (
      <div aria-busy="true">
        <span role="status" className="sr-only">
          Loading contest
        </span>
        <Skeleton className="skeleton--title" />
        <div style={{ height: 24 }} />
        <Skeleton lines={5} className="skeleton--row" />
      </div>
    )
  }
  if (isError || !data)
    return <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />

  const duration = new Date(data.endsAt).getTime() - new Date(data.startsAt).getTime()
  const started = status !== 'UPCOMING'
  // Admins see problems before the start.
  const showProblems = started || data.problems.length > 0

  return (
    <>
      <nav aria-label="Breadcrumb">
        <ol className="breadcrumbs">
          <li>
            <Link to="/contests">Contests</Link>
          </li>
          <li aria-current="page">{data.title}</li>
        </ol>
      </nav>
      <div className="page-header">
        <div>
          <div className="row" style={{ marginBottom: 8 }}>
            <StatusBadge startsAt={data.startsAt} endsAt={data.endsAt} />
            <Countdown startsAt={data.startsAt} endsAt={data.endsAt} />
          </div>
          <h1>{data.title}</h1>
        </div>
        <div className="row">
          {started && (
            <Link className={buttonClass('secondary')} to={`/contests/${data.id}/standings`}>
              Standings
            </Link>
          )}
          <Registration contest={data} />
        </div>
      </div>

      <div className="grid grid--sidebar">
        <div className="stack">
          {showProblems ? (
            data.problems.length ? (
              <ProblemsTable contest={data} />
            ) : (
              <div className="card">
                <EmptyState title="No problems yet" icon="🧩">
                  <p>The organisers haven&apos;t added problems to this contest.</p>
                </EmptyState>
              </div>
            )
          ) : (
            <Alert tone="info">
              Problems appear when the contest starts on {formatDateTime(data.startsAt)}.
              {!data.registered && ' Register now so you are ready to go.'}
            </Alert>
          )}
          {data.description.trim() && (
            <section className="card" aria-labelledby="about-heading">
              <h2 id="about-heading" className="card__title">
                About this contest
              </h2>
              <Markdown>{data.description}</Markdown>
            </section>
          )}
        </div>
        <aside className="card" aria-label="Contest details">
          <dl className="facts">
            <dt>Starts</dt>
            <dd>
              <time dateTime={data.startsAt}>{formatDateTime(data.startsAt)}</time>
            </dd>
            <dt>Ends</dt>
            <dd>
              <time dateTime={data.endsAt}>{formatDateTime(data.endsAt)}</time>
            </dd>
            <dt>Duration</dt>
            <dd>{formatDuration(duration)}</dd>
            <dt>Problems</dt>
            <dd>{data.problemCount}</dd>
            <dt>Participants</dt>
            <dd>{data.participantCount}</dd>
          </dl>
          <p className="muted" style={{ margin: 0, fontSize: '0.85rem' }}>
            Ranking: points first, then penalty (minutes to each first accept plus 10 per rejected
            attempt).
          </p>
        </aside>
      </div>
    </>
  )
}
