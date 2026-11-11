const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

const pad = (n: number) => String(n).padStart(2, '0')

/** "2d 03:04:05" / "03:04:05"; negative values clamp to zero. */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const days = Math.floor(total / 86_400)
  const h = Math.floor((total % 86_400) / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const clock = `${pad(h)}:${pad(m)}:${pad(s)}`
  return days > 0 ? `${days}d ${clock}` : clock
}

/** Human duration: "45 min", "2 h 30 min", "3 days 4 h". */
export function formatDuration(ms: number): string {
  const safe = Math.max(0, ms)
  if (safe < HOUR) return `${Math.max(1, Math.round(safe / MINUTE))} min`
  if (safe < DAY) {
    const h = Math.floor(safe / HOUR)
    const m = Math.round((safe % HOUR) / MINUTE)
    return m ? `${h} h ${m} min` : `${h} h`
  }
  const d = Math.floor(safe / DAY)
  const h = Math.round((safe % DAY) / HOUR)
  const days = `${d} day${d === 1 ? '' : 's'}`
  return h ? `${days} ${h} h` : days
}

const dateTime = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
})
const dateOnly = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })

export const formatDateTime = (iso: string) => dateTime.format(new Date(iso))
export const formatDate = (iso: string) => dateOnly.format(new Date(iso))

/** "just now", "5 min ago", "3 h ago", "2 days ago", then a date. */
export function formatRelative(iso: string, now = Date.now()): string {
  const diff = now - new Date(iso).getTime()
  if (diff < MINUTE) return 'just now'
  if (diff < HOUR) return `${Math.floor(diff / MINUTE)} min ago`
  if (diff < DAY) return `${Math.floor(diff / HOUR)} h ago`
  if (diff < 7 * DAY) {
    const d = Math.floor(diff / DAY)
    return `${d} day${d === 1 ? '' : 's'} ago`
  }
  return formatDate(iso)
}

/** ISO instant -> value for <input type="datetime-local"> in local time. */
export function toLocalInput(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** datetime-local value (local time) -> UTC ISO string, or null if invalid. */
export function fromLocalInput(value: string): string | null {
  if (!value) return null
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}
