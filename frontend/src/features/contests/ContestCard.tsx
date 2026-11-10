import { Link } from 'react-router'
import type { ContestSummary } from '@/api/types'
import { Badge } from '@/components/ui/Feedback'
import { contestStatus, countdownLabel, STATUS_LABELS } from '@/lib/contest'
import { useNow } from '@/lib/hooks'
import { formatDateTime, formatDuration } from '@/lib/time'
import calendarIcon from '@/assets/date_calendar.svg'
import durationIcon from '@/assets/duration.svg'
import participantsIcon from '@/assets/participants.svg'

const STATUS_TONE = { UPCOMING: 'info', ONGOING: 'success', ENDED: 'neutral' } as const

export function StatusBadge({ startsAt, endsAt }: { startsAt: string; endsAt: string }) {
  const status = contestStatus(startsAt, endsAt, useNow(1000))
  return <Badge tone={STATUS_TONE[status]}>{STATUS_LABELS[status]}</Badge>
}

export function Countdown({ startsAt, endsAt }: { startsAt: string; endsAt: string }) {
  const now = useNow(1000)
  const label = countdownLabel(startsAt, endsAt, now)
  return (
    <span className="countdown" role="timer" aria-live="off">
      {label}
    </span>
  )
}

export function ContestCard({
  contest,
  headingLevel = 3,
}: {
  contest: ContestSummary
  /** Level of the title heading: 3 under a section heading, 2 directly under the page title. */
  headingLevel?: 2 | 3
}) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3'
  const duration = new Date(contest.endsAt).getTime() - new Date(contest.startsAt).getTime()
  return (
    <article className="card contest-card">
      <div className="contest-card__top">
        <StatusBadge startsAt={contest.startsAt} endsAt={contest.endsAt} />
        {contest.registered && <Badge tone="success">Registered</Badge>}
      </div>
      <Heading className="contest-card__title">
        <Link to={`/contests/${contest.id}`}>{contest.title}</Link>
      </Heading>
      <ul className="contest-card__meta">
        <li>
          <img src={calendarIcon} alt="" />
          <span>
            <span className="sr-only">Starts </span>
            <time dateTime={contest.startsAt}>{formatDateTime(contest.startsAt)}</time>
          </span>
        </li>
        <li>
          <img src={durationIcon} alt="" />
          <span>
            <span className="sr-only">Duration </span>
            {formatDuration(duration)}
          </span>
        </li>
        <li>
          <img src={participantsIcon} alt="" />
          <span>
            {contest.participantCount} participant{contest.participantCount === 1 ? '' : 's'} ·{' '}
            {contest.problemCount} problem{contest.problemCount === 1 ? '' : 's'}
          </span>
        </li>
      </ul>
      <div className="contest-card__footer">
        <Countdown startsAt={contest.startsAt} endsAt={contest.endsAt} />
      </div>
    </article>
  )
}
