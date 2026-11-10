import { useCallback, useEffect, useRef, useState } from 'react'
import { useDispatch } from 'react-redux'
import { api } from '@/api/baseApi'
import { useLazySubmissionQuery } from '@/api/endpoints'
import type { Submission } from '@/api/types'
import type { AppDispatch } from '@/app/store'
import { errorMessage } from '@/lib/errors'
import { isPending, pollDelay } from '@/lib/verdict'

const MAX_FAILURES = 5

/**
 * Polls GET /submissions/{id} (1 s, then backing off to 3 s) until the
 * verdict is final, then refreshes everything a verdict can change.
 */
export function useSubmissionPoller() {
  const [submission, setSubmission] = useState<Submission | null>(null)
  const [pollError, setPollError] = useState<string | null>(null)
  const [trigger] = useLazySubmissionQuery()
  const dispatch = useDispatch<AppDispatch>()
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const generation = useRef(0)

  const stop = useCallback(() => {
    generation.current += 1
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
  }, [])

  useEffect(() => stop, [stop])

  const finish = useCallback(
    (s: Submission) => {
      dispatch(
        api.util.invalidateTags([
          { type: 'Problem', id: s.problemId },
          { type: 'Contest', id: s.contestId },
          { type: 'Standings', id: s.contestId },
          'Submissions',
          'Profile',
          'Leaderboard',
        ]),
      )
    },
    [dispatch],
  )

  const schedule = useCallback(
    (id: number, attempt: number, failures: number, gen: number) => {
      timer.current = setTimeout(async () => {
        if (gen !== generation.current) return
        try {
          const next = await trigger(id, false).unwrap()
          if (gen !== generation.current) return
          setSubmission(next)
          setPollError(null)
          if (isPending(next.status)) schedule(id, attempt + 1, 0, gen)
          else finish(next)
        } catch (e) {
          if (gen !== generation.current) return
          if (failures + 1 >= MAX_FAILURES) {
            setPollError(errorMessage(e))
            return
          }
          schedule(id, attempt + 1, failures + 1, gen)
        }
      }, pollDelay(attempt))
    },
    [trigger, finish],
  )

  /** Shows a submission and starts polling if it is not judged yet. */
  const track = useCallback(
    (s: Submission) => {
      stop()
      setSubmission(s)
      setPollError(null)
      if (isPending(s.status)) schedule(s.id, 0, 0, generation.current)
      else finish(s)
    },
    [stop, schedule, finish],
  )

  const resume = useCallback(() => {
    if (!submission) return
    stop()
    setPollError(null)
    schedule(submission.id, 0, 0, generation.current)
  }, [submission, stop, schedule])

  const clear = useCallback(() => {
    stop()
    setSubmission(null)
    setPollError(null)
  }, [stop])

  return { submission, pollError, track, resume, clear }
}
