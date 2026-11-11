import type { AdminContest, ContestInput } from '@/api/types'
import { fromLocalInput, toLocalInput } from '@/lib/time'
import { compact, validateLength } from '@/lib/validation'

const MAX_DURATION = 30 * 24 * 60 * 60 * 1000

export interface FormState {
  title: string
  description: string
  startsAt: string
  endsAt: string
  published: boolean
}

export function initial(c?: AdminContest): FormState {
  if (c) {
    return {
      title: c.title,
      description: c.description,
      startsAt: toLocalInput(c.startsAt),
      endsAt: toLocalInput(c.endsAt),
      published: c.published,
    }
  }
  // Default: tomorrow at 12:00 for two hours.
  const start = new Date()
  start.setDate(start.getDate() + 1)
  start.setHours(12, 0, 0, 0)
  const end = new Date(start.getTime() + 2 * 60 * 60 * 1000)
  return {
    title: '',
    description: '',
    startsAt: toLocalInput(start.toISOString()),
    endsAt: toLocalInput(end.toISOString()),
    published: false,
  }
}

/** Validates the form and converts local datetimes to UTC ISO strings. */
export function toContestInput(f: FormState): {
  input?: ContestInput
  errors: Record<string, string>
} {
  const startsAt = fromLocalInput(f.startsAt)
  const endsAt = fromLocalInput(f.endsAt)
  let range: string | undefined
  if (startsAt && endsAt) {
    const ms = new Date(endsAt).getTime() - new Date(startsAt).getTime()
    if (ms <= 0) range = 'The end must be after the start.'
    else if (ms > MAX_DURATION) range = 'A contest can last at most 30 days.'
  }
  const errors = compact({
    title: validateLength(f.title.trim(), { label: 'Title', min: 3, max: 120 }),
    description: validateLength(f.description, { label: 'Description', max: 10_000 }),
    startsAt: startsAt ? undefined : 'Pick a start date and time.',
    endsAt: endsAt ? range : 'Pick an end date and time.',
  })
  if (Object.keys(errors).length || !startsAt || !endsAt) return { errors }
  return {
    errors,
    input: {
      title: f.title.trim(),
      description: f.description,
      startsAt,
      endsAt,
      published: f.published,
    },
  }
}
