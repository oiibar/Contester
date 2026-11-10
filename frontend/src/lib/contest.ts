import type { ContestStatus, Difficulty } from '@/api/types'
import { formatCountdown } from './time'

/** Status computed from the clock, so pages update without refetching. */
export function contestStatus(startsAt: string, endsAt: string, now = Date.now()): ContestStatus {
  if (now < new Date(startsAt).getTime()) return 'UPCOMING'
  if (now < new Date(endsAt).getTime()) return 'ONGOING'
  return 'ENDED'
}

export const STATUS_LABELS: Record<ContestStatus, string> = {
  UPCOMING: 'Upcoming',
  ONGOING: 'Live',
  ENDED: 'Ended',
}

/** Tab key in the URL -> API status. */
export const STATUS_TABS = [
  { key: 'ongoing', status: 'ONGOING', label: 'Ongoing' },
  { key: 'upcoming', status: 'UPCOMING', label: 'Upcoming' },
  { key: 'past', status: 'ENDED', label: 'Past' },
] as const satisfies readonly { key: string; status: ContestStatus; label: string }[]

export type StatusTabKey = (typeof STATUS_TABS)[number]['key']

export function tabFor(key: string | null) {
  return STATUS_TABS.find((t) => t.key === key) ?? STATUS_TABS[0]
}

/** "Starts in 1d 02:03:04" / "Ends in 00:10:00" / "Ended". */
export function countdownLabel(startsAt: string, endsAt: string, now = Date.now()): string {
  const status = contestStatus(startsAt, endsAt, now)
  if (status === 'UPCOMING')
    return `Starts in ${formatCountdown(new Date(startsAt).getTime() - now)}`
  if (status === 'ONGOING') return `Ends in ${formatCountdown(new Date(endsAt).getTime() - now)}`
  return 'Ended'
}

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  EASY: 'Easy',
  MEDIUM: 'Medium',
  HARD: 'Hard',
}

/** Problem label for a 1-based position: 1 -> A, 26 -> Z, 27 -> AA. */
export function problemLabel(position: number): string {
  let n = Math.max(1, Math.floor(position))
  let out = ''
  while (n > 0) {
    const r = (n - 1) % 26
    out = String.fromCharCode(65 + r) + out
    n = Math.floor((n - 1) / 26)
  }
  return out
}
