import { type FormEvent, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import {
  useAdminContestQuery,
  useAdminProblemsQuery,
  useCreateContestMutation,
  useDeleteProblemMutation,
  useUpdateContestMutation,
} from '@/api/endpoints'
import type { AdminContest, AdminProblem } from '@/api/types'
import { type FormState, initial, toContestInput } from '@/features/admin/contestForm'
import { MarkdownField } from '@/features/admin/MarkdownField'
import { DIFFICULTY_LABELS } from '@/lib/contest'
import { errorMessage, fieldErrors, statusOf } from '@/lib/errors'
import { usePageTitle } from '@/lib/hooks'
import { formatDuration, fromLocalInput } from '@/lib/time'
import { toast } from '@/lib/toast'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/Dialog'
import { EmptyState, ErrorState, LoadingBlock } from '@/components/ui/Feedback'
import { Checkbox, TextField } from '@/components/ui/Field'
import { buttonClass } from '@/components/ui/buttonClass'
import { NotFoundPage } from '@/pages/NotFoundPage'

function ContestForm({ contest }: { contest?: AdminContest }) {
  const navigate = useNavigate()
  const [create, createState] = useCreateContestMutation()
  const [update, updateState] = useUpdateContestMutation()
  const [form, setForm] = useState<FormState>(() => initial(contest))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) =>
    setForm((f) => ({ ...f, [k]: v }))

  const startIso = fromLocalInput(form.startsAt)
  const endIso = fromLocalInput(form.endsAt)
  const duration =
    startIso && endIso ? new Date(endIso).getTime() - new Date(startIso).getTime() : 0

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const { input, errors: next } = toContestInput(form)
    setErrors(next)
    if (!input) return
    try {
      if (contest) {
        await update({ id: contest.id, body: input }).unwrap()
        toast.success('Contest saved.')
      } else {
        const created = await create(input).unwrap()
        toast.success('Contest created. Now add problems.')
        navigate(`/admin/contests/${created.id}`, { replace: true })
      }
    } catch (err) {
      const fields = fieldErrors(err)
      if (Object.keys(fields).length) setErrors(fields)
      else toast.error(errorMessage(err))
    }
  }

  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone

  return (
    <form className="card form" onSubmit={onSubmit} noValidate>
      <TextField
        label="Title"
        maxLength={120}
        value={form.title}
        onChange={(e) => set('title', e.target.value)}
        error={errors.title}
      />
      <div className="grid grid--2">
        <TextField
          label="Starts"
          type="datetime-local"
          value={form.startsAt}
          onChange={(e) => set('startsAt', e.target.value)}
          error={errors.startsAt}
          hint={`Your local time (${tz}).`}
        />
        <TextField
          label="Ends"
          type="datetime-local"
          value={form.endsAt}
          onChange={(e) => set('endsAt', e.target.value)}
          error={errors.endsAt}
          hint={duration > 0 ? `Duration: ${formatDuration(duration)}` : undefined}
        />
      </div>
      <MarkdownField
        label="Description"
        value={form.description}
        onChange={(v) => set('description', v)}
        error={errors.description}
        max={10_000}
      />
      <Checkbox
        label="Published"
        description="Published contests are visible to everyone. Drafts are only visible to admins."
        checked={form.published}
        onChange={(e) => set('published', e.target.checked)}
      />
      <div className="form__actions">
        <Button type="submit" loading={createState.isLoading || updateState.isLoading}>
          {contest ? 'Save contest' : 'Create contest'}
        </Button>
        <Link className={buttonClass('ghost')} to="/admin">
          Cancel
        </Link>
      </div>
    </form>
  )
}

function ProblemsSection({ contestId }: { contestId: number }) {
  const { data, error, isLoading, isError, refetch } = useAdminProblemsQuery(contestId)
  const [remove, removing] = useDeleteProblemMutation()
  const [toDelete, setToDelete] = useState<AdminProblem | null>(null)
  const sorted = [...(data ?? [])].sort((a, b) => a.position - b.position)

  return (
    <section className="card" aria-labelledby="problems-heading">
      <div className="page-header" style={{ marginBottom: 16 }}>
        <h2 id="problems-heading" style={{ margin: 0 }}>
          Problems
        </h2>
        <Link
          className={buttonClass('primary', 'sm')}
          to={`/admin/contests/${contestId}/problems/new`}
        >
          Add problem
        </Link>
      </div>
      {isLoading ? (
        <LoadingBlock label="Loading problems" lines={3} />
      ) : isError ? (
        <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />
      ) : sorted.length === 0 ? (
        <EmptyState title="No problems yet" icon="🧩">
          <p>Add the first problem to this contest.</p>
        </EmptyState>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <caption className="sr-only">Problems</caption>
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col">Title</th>
                <th scope="col">Difficulty</th>
                <th scope="col" className="num">
                  Points
                </th>
                <th scope="col" className="num">
                  Tests
                </th>
                <th scope="col">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((p) => (
                <tr key={p.id}>
                  <td>
                    <strong>{p.label}</strong>
                  </td>
                  <td>
                    <Link to={`/admin/problems/${p.id}`}>{p.title}</Link>
                  </td>
                  <td>{DIFFICULTY_LABELS[p.difficulty]}</td>
                  <td className="num">{p.points}</td>
                  <td className="num">
                    {p.testCount} <span className="muted">({p.sampleCount} samples)</span>
                  </td>
                  <td>
                    <div className="row" style={{ justifyContent: 'flex-end' }}>
                      <Link
                        className={buttonClass('secondary', 'sm')}
                        to={`/admin/problems/${p.id}`}
                      >
                        Edit
                      </Link>
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Delete ${p.title}`}
                        onClick={() => setToDelete(p)}
                      >
                        Delete
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ConfirmDialog
        open={toDelete !== null}
        title={`Delete problem “${toDelete?.title ?? ''}”?`}
        description="Its tests and submissions are deleted too. This cannot be undone."
        confirmLabel="Delete problem"
        loading={removing.isLoading}
        onClose={() => setToDelete(null)}
        onConfirm={async () => {
          if (!toDelete) return
          try {
            await remove({ id: toDelete.id, contestId }).unwrap()
            toast.success('Problem deleted.')
            setToDelete(null)
          } catch (e) {
            toast.error(errorMessage(e))
          }
        }}
      />
    </section>
  )
}

export default function AdminContestEditPage() {
  const params = useParams()
  const isNew = params.id === undefined
  const id = Number(params.id)
  const valid = isNew || (Number.isInteger(id) && id > 0)
  const { data, error, isLoading, isError, refetch } = useAdminContestQuery(id, {
    skip: isNew || !valid,
  })
  usePageTitle(isNew ? 'Admin · New contest' : `Admin · ${data?.title ?? 'Contest'}`)

  if (!valid || statusOf(error) === 404) return <NotFoundPage />

  return (
    <>
      <nav aria-label="Breadcrumb">
        <ol className="breadcrumbs">
          <li>
            <Link to="/admin">Admin</Link>
          </li>
          <li aria-current="page">{isNew ? 'New contest' : (data?.title ?? 'Contest')}</li>
        </ol>
      </nav>
      <div className="page-header">
        <h1>{isNew ? 'New contest' : 'Edit contest'}</h1>
        {data?.published && (
          <Link className={buttonClass('secondary')} to={`/contests/${data.id}`}>
            View public page
          </Link>
        )}
      </div>
      {isNew ? (
        <ContestForm />
      ) : isLoading ? (
        <LoadingBlock label="Loading contest" lines={5} />
      ) : isError || !data ? (
        <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />
      ) : (
        <div className="stack">
          <ContestForm key={data.updatedAt} contest={data} />
          <ProblemsSection contestId={data.id} />
        </div>
      )}
    </>
  )
}
