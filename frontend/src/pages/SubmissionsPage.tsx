import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useContestQuery, useContestsQuery, useSubmissionsQuery } from '@/api/endpoints'
import { SubmissionDialog } from '@/features/submissions/SubmissionDialog'
import { SubmissionsTable } from '@/features/submissions/SubmissionsTable'
import { errorMessage } from '@/lib/errors'
import { usePageTitle } from '@/lib/hooks'
import { Button } from '@/components/ui/Button'
import { EmptyState, ErrorState, LoadingBlock } from '@/components/ui/Feedback'
import { SelectField } from '@/components/ui/Field'
import { Pagination } from '@/components/ui/Pagination'
import { buttonClass } from '@/components/ui/buttonClass'

const positiveInt = (v: string | null) => {
  const n = Number(v)
  return Number.isInteger(n) && n > 0 ? n : undefined
}

export default function SubmissionsPage() {
  usePageTitle('My submissions')
  const [params, setParams] = useSearchParams()
  const contestId = positiveInt(params.get('contestId'))
  const problemId = positiveInt(params.get('problemId'))
  const page = Math.max(0, Number(params.get('page') ?? '0') || 0)
  const [open, setOpen] = useState<number | null>(null)

  const { data, error, isLoading, isError, isFetching, refetch } = useSubmissionsQuery({
    contestId,
    problemId,
    page,
  })

  // Filter options: contests that have problems to submit to.
  const ongoing = useContestsQuery({ status: 'ONGOING', size: 50 })
  const past = useContestsQuery({ status: 'ENDED', size: 50 })
  const contest = useContestQuery(contestId ?? 0, { skip: !contestId })
  const contestOptions = useMemo(
    () =>
      [...(ongoing.data?.items ?? []), ...(past.data?.items ?? [])].map((c) => ({
        value: String(c.id),
        label: c.title,
      })),
    [ongoing.data, past.data],
  )

  function update(next: Record<string, string | undefined>) {
    const p = new URLSearchParams(params)
    for (const [k, v] of Object.entries(next)) {
      if (v) p.set(k, v)
      else p.delete(k)
    }
    p.delete('page')
    setParams(p)
  }

  const filtered = Boolean(contestId || problemId)

  return (
    <>
      <div className="page-header">
        <div>
          <h1>My submissions</h1>
          <p>Every solution you have sent, newest first.</p>
        </div>
      </div>
      <div className="toolbar" style={{ justifyContent: 'flex-start' }}>
        <SelectField
          label="Contest"
          value={contestId ? String(contestId) : ''}
          placeholder="All contests"
          options={contestOptions}
          onChange={(e) => update({ contestId: e.target.value, problemId: undefined })}
        />
        <SelectField
          label="Problem"
          value={problemId ? String(problemId) : ''}
          placeholder="All problems"
          disabled={!contest.data}
          options={(contest.data?.problems ?? []).map((p) => ({
            value: String(p.id),
            label: `${p.label}. ${p.title}`,
          }))}
          onChange={(e) => update({ problemId: e.target.value })}
        />
        {filtered && (
          <Button variant="ghost" onClick={() => setParams({})}>
            Clear filters
          </Button>
        )}
      </div>

      {isLoading ? (
        <LoadingBlock label="Loading submissions" lines={6} />
      ) : isError || !data ? (
        <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />
      ) : data.items.length === 0 ? (
        <EmptyState
          title={filtered ? 'No submissions match these filters' : 'No submissions yet'}
          icon="📝"
          action={
            filtered ? (
              <Button variant="secondary" onClick={() => setParams({})}>
                Clear filters
              </Button>
            ) : (
              <Link className={buttonClass('primary')} to="/contests">
                Find a problem
              </Link>
            )
          }
        >
          <p>
            {filtered
              ? 'Try another contest or problem.'
              : 'Solve a problem and your submissions show up here.'}
          </p>
        </EmptyState>
      ) : (
        <>
          <div className="card card--flush" aria-busy={isFetching}>
            <SubmissionsTable items={data.items} onOpen={setOpen} caption="My submissions" />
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
            label="Submission pages"
          />
        </>
      )}
      <SubmissionDialog id={open} onClose={() => setOpen(null)} />
    </>
  )
}
