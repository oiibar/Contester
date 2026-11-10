import type { RunResult, Submission, SubmissionStatus } from '@/api/types'

export type Tone = 'success' | 'danger' | 'warning' | 'info' | 'neutral'

interface VerdictInfo {
  label: string
  short: string
  tone: Tone
}

export const VERDICTS: Record<SubmissionStatus, VerdictInfo> = {
  QUEUED: { label: 'In queue', short: 'Queued', tone: 'info' },
  RUNNING: { label: 'Running tests', short: 'Running', tone: 'info' },
  ACCEPTED: { label: 'Accepted', short: 'AC', tone: 'success' },
  WRONG_ANSWER: { label: 'Wrong answer', short: 'WA', tone: 'danger' },
  TIME_LIMIT_EXCEEDED: { label: 'Time limit exceeded', short: 'TLE', tone: 'warning' },
  MEMORY_LIMIT_EXCEEDED: { label: 'Memory limit exceeded', short: 'MLE', tone: 'warning' },
  RUNTIME_ERROR: { label: 'Runtime error', short: 'RE', tone: 'danger' },
  COMPILATION_ERROR: { label: 'Compilation error', short: 'CE', tone: 'warning' },
  INTERNAL_ERROR: { label: 'Judge error', short: 'IE', tone: 'neutral' },
}

export const isPending = (status: SubmissionStatus) => status === 'QUEUED' || status === 'RUNNING'

/** "Wrong answer on test 3" / "Accepted" / "Running tests (2/10)". */
export function verdictText(
  s: Pick<Submission, 'status' | 'failedTest' | 'passedCount' | 'totalCount'>,
): string {
  const v = VERDICTS[s.status]
  if (s.status === 'RUNNING' && s.totalCount > 0) {
    return `${v.label} (${s.passedCount}/${s.totalCount})`
  }
  if (
    s.failedTest &&
    ['WRONG_ANSWER', 'TIME_LIMIT_EXCEEDED', 'MEMORY_LIMIT_EXCEEDED', 'RUNTIME_ERROR'].includes(
      s.status,
    )
  ) {
    return `${v.label} on test ${s.failedTest}`
  }
  return v.label
}

export const RUN_STATUS: Record<RunResult['status'], { label: string; tone: Tone }> = {
  OK: { label: 'Finished', tone: 'success' },
  COMPILATION_ERROR: { label: 'Compilation error', tone: 'warning' },
  RUNTIME_ERROR: { label: 'Runtime error', tone: 'danger' },
  TIME_LIMIT_EXCEEDED: { label: 'Time limit exceeded', tone: 'warning' },
  MEMORY_LIMIT_EXCEEDED: { label: 'Memory limit exceeded', tone: 'warning' },
}

export const formatTimeMs = (ms: number | null | undefined) =>
  ms === null || ms === undefined ? '—' : ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(2)} s`

/** Delay before the n-th poll (0-based): 1 s, 1 s, 1.5 s, 2 s, then 3 s. */
export function pollDelay(attempt: number): number {
  const schedule = [1000, 1000, 1500, 2000]
  return schedule[attempt] ?? 3000
}
