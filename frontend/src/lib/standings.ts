import type { StandingsCell } from '@/api/types'

/**
 * Standings cell in the classic ICPC notation. `attempts` counts every
 * judged submission up to and including the first accepted one (or all of
 * them if unsolved):
 *   solved first try   -> "+"
 *   solved after 2 WAs -> "+2"
 *   3 rejected         -> "−3"
 *   nothing            -> ""
 */
export function cellText(cell: StandingsCell | undefined): string {
  if (!cell) return ''
  if (cell.solved) return cell.attempts > 1 ? `+${cell.attempts - 1}` : '+'
  return cell.attempts > 0 ? `−${cell.attempts}` : ''
}

/** "1:05" for 65 minutes after the start. */
export function minuteText(minute: number | null): string {
  if (minute === null) return ''
  const h = Math.floor(minute / 60)
  const m = minute % 60
  return `${h}:${String(m).padStart(2, '0')}`
}

export function cellLabel(cell: StandingsCell | undefined, problemLabel: string): string {
  if (!cell || (!cell.solved && cell.attempts === 0)) return `${problemLabel}: not attempted`
  if (cell.solved) {
    const rejected = cell.attempts - 1
    return `${problemLabel}: solved at ${minuteText(cell.solvedAtMinute)}${
      rejected > 0 ? ` after ${rejected} rejected attempt${rejected === 1 ? '' : 's'}` : ''
    }`
  }
  return `${problemLabel}: ${cell.attempts} rejected attempt${cell.attempts === 1 ? '' : 's'}`
}
