import { type FormEvent, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import {
  useAdminContestQuery,
  useAdminProblemQuery,
  useAdminProblemsQuery,
  useCreateProblemMutation,
  useRejudgeMutation,
  useUpdateProblemMutation,
} from '@/api/endpoints'
import type { AdminProblem, Difficulty, ProblemInput } from '@/api/types'
import { MarkdownField } from '@/features/admin/MarkdownField'
import { TestCaseEditor } from '@/features/admin/TestCaseEditor'
import { DIFFICULTY_LABELS, problemLabel } from '@/lib/contest'
import { errorMessage, fieldErrors, statusOf } from '@/lib/errors'
import { usePageTitle } from '@/lib/hooks'
import { toast } from '@/lib/toast'
import { compact, validateIntRange, validateLength } from '@/lib/validation'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/Dialog'
import { ErrorState, LoadingBlock } from '@/components/ui/Feedback'
import { SelectField, TextField } from '@/components/ui/Field'
import { Markdown } from '@/components/ui/Markdown'
import { buttonClass } from '@/components/ui/buttonClass'
import { NotFoundPage } from '@/pages/NotFoundPage'

type Form = Record<
  | 'title'
  | 'statement'
  | 'inputSpec'
  | 'outputSpec'
  | 'timeLimitMs'
  | 'memoryLimitMb'
  | 'points'
  | 'position',
  string
> & { difficulty: Difficulty }

const DIFFICULTIES = (Object.keys(DIFFICULTY_LABELS) as Difficulty[]).map((d) => ({
  value: d,
  label: DIFFICULTY_LABELS[d],
}))

function initial(p: AdminProblem | undefined, nextPosition: number): Form {
  return {
    title: p?.title ?? '',
    statement: p?.statement ?? '',
    inputSpec: p?.inputSpec ?? '',
    outputSpec: p?.outputSpec ?? '',
    timeLimitMs: String(p?.timeLimitMs ?? 1000),
    memoryLimitMb: String(p?.memoryLimitMb ?? 256),
    points: String(p?.points ?? 100),
    position: String(p?.position ?? nextPosition),
    difficulty: p?.difficulty ?? 'EASY',
  }
}

function validate(f: Form): { input?: ProblemInput; errors: Record<string, string> } {
  const errors = compact({
    title: validateLength(f.title.trim(), { label: 'Title', min: 3, max: 120 }),
    statement: validateLength(f.statement, { label: 'Statement', max: 20_000 }),
    inputSpec: validateLength(f.inputSpec, { label: 'Input specification', max: 20_000 }),
    outputSpec: validateLength(f.outputSpec, { label: 'Output specification', max: 20_000 }),
    timeLimitMs: validateIntRange(f.timeLimitMs, { label: 'Time limit', min: 250, max: 10_000 }),
    memoryLimitMb: validateIntRange(f.memoryLimitMb, { label: 'Memory limit', min: 32, max: 512 }),
    points: validateIntRange(f.points, { label: 'Points', min: 1, max: 10_000 }),
    position: validateIntRange(f.position, { label: 'Position', min: 1, max: 1000 }),
  })
  if (Object.keys(errors).length) return { errors }
  return {
    errors,
    input: {
      title: f.title.trim(),
      statement: f.statement,
      inputSpec: f.inputSpec,
      outputSpec: f.outputSpec,
      timeLimitMs: Number(f.timeLimitMs),
      memoryLimitMb: Number(f.memoryLimitMb),
      points: Number(f.points),
      position: Number(f.position),
      difficulty: f.difficulty,
    },
  }
}

function ProblemForm({
  contestId,
  problem,
  nextPosition,
}: {
  contestId: number
  problem?: AdminProblem
  nextPosition: number
}) {
  const navigate = useNavigate()
  const [create, createState] = useCreateProblemMutation()
  const [update, updateState] = useUpdateProblemMutation()
  const [form, setForm] = useState<Form>(() => initial(problem, nextPosition))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [preview, setPreview] = useState(false)
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }))

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const { input, errors: next } = validate(form)
    setErrors(next)
    if (!input) return
    try {
      if (problem) {
        await update({ id: problem.id, contestId, body: input }).unwrap()
        toast.success('Problem saved.')
      } else {
        const created = await create({ contestId, body: input }).unwrap()
        toast.success('Problem created. Now add tests.')
        navigate(`/admin/problems/${created.id}`, { replace: true })
      }
    } catch (err) {
      const fields = fieldErrors(err)
      if (Object.keys(fields).length) setErrors(fields)
      else toast.error(errorMessage(err))
    }
  }

  const position = Number(form.position)

  return (
    <form className="card form" onSubmit={onSubmit} noValidate>
      <div className="grid grid--2">
        <TextField
          label="Title"
          maxLength={120}
          value={form.title}
          onChange={(e) => set('title', e.target.value)}
          error={errors.title}
        />
        <TextField
          label="Position"
          type="number"
          min={1}
          value={form.position}
          onChange={(e) => set('position', e.target.value)}
          error={errors.position}
          hint={
            Number.isInteger(position) && position > 0
              ? `Label: ${problemLabel(position)}`
              : undefined
          }
        />
      </div>
      <div className="grid grid--2">
        <SelectField
          label="Difficulty"
          value={form.difficulty}
          options={DIFFICULTIES}
          onChange={(e) => set('difficulty', e.target.value as Difficulty)}
        />
        <TextField
          label="Points"
          type="number"
          min={1}
          max={10000}
          value={form.points}
          onChange={(e) => set('points', e.target.value)}
          error={errors.points}
        />
      </div>
      <div className="grid grid--2">
        <TextField
          label="Time limit (ms)"
          type="number"
          min={250}
          max={10000}
          step={50}
          value={form.timeLimitMs}
          onChange={(e) => set('timeLimitMs', e.target.value)}
          error={errors.timeLimitMs}
          hint="250–10 000 ms"
        />
        <TextField
          label="Memory limit (MB)"
          type="number"
          min={32}
          max={512}
          value={form.memoryLimitMb}
          onChange={(e) => set('memoryLimitMb', e.target.value)}
          error={errors.memoryLimitMb}
          hint="32–512 MB"
        />
      </div>
      <MarkdownField
        label="Statement"
        value={form.statement}
        onChange={(v) => set('statement', v)}
        error={errors.statement}
        max={20_000}
        rows={10}
      />
      <MarkdownField
        label="Input specification"
        value={form.inputSpec}
        onChange={(v) => set('inputSpec', v)}
        error={errors.inputSpec}
        max={20_000}
        rows={4}
      />
      <MarkdownField
        label="Output specification"
        value={form.outputSpec}
        onChange={(v) => set('outputSpec', v)}
        error={errors.outputSpec}
        max={20_000}
        rows={4}
      />
      <div className="form__actions">
        <Button type="submit" loading={createState.isLoading || updateState.isLoading}>
          {problem ? 'Save problem' : 'Create problem'}
        </Button>
        <Button variant="secondary" onClick={() => setPreview((v) => !v)} aria-expanded={preview}>
          {preview ? 'Hide preview' : 'Preview problem'}
        </Button>
        <Link className={buttonClass('ghost')} to={`/admin/contests/${contestId}`}>
          Back to contest
        </Link>
      </div>
      {preview && (
        <section className="preview" aria-label="Problem preview">
          <h2>
            {Number.isInteger(position) && position > 0 ? `${problemLabel(position)}. ` : ''}
            {form.title || 'Untitled problem'}
          </h2>
          <Markdown>{form.statement || '*No statement yet.*'}</Markdown>
          {form.inputSpec.trim() && (
            <>
              <h3>Input</h3>
              <Markdown>{form.inputSpec}</Markdown>
            </>
          )}
          {form.outputSpec.trim() && (
            <>
              <h3>Output</h3>
              <Markdown>{form.outputSpec}</Markdown>
            </>
          )}
        </section>
      )}
    </form>
  )
}

function Rejudge({ problemId }: { problemId: number }) {
  const [rejudge, { isLoading }] = useRejudgeMutation()
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Rejudge all submissions
      </Button>
      <ConfirmDialog
        open={open}
        title="Rejudge every submission?"
        description="All submissions to this problem are judged again with the current tests. Verdicts and standings may change."
        confirmLabel="Rejudge"
        loading={isLoading}
        onClose={() => setOpen(false)}
        onConfirm={async () => {
          try {
            const { queued } = await rejudge(problemId).unwrap()
            toast.success(`${queued} submission${queued === 1 ? '' : 's'} queued for rejudging.`)
            setOpen(false)
          } catch (e) {
            toast.error(errorMessage(e))
          }
        }}
      />
    </>
  )
}

export default function AdminProblemEditPage() {
  const params = useParams()
  const isNew = params.problemId === undefined
  const problemId = Number(params.problemId)
  const problem = useAdminProblemQuery(problemId, { skip: isNew || !(problemId > 0) })
  const contestId = isNew ? Number(params.contestId) : (problem.data?.contestId ?? 0)
  const contest = useAdminContestQuery(contestId, { skip: !(contestId > 0) })
  const siblings = useAdminProblemsQuery(contestId, { skip: !isNew || !(contestId > 0) })
  usePageTitle(isNew ? 'Admin · New problem' : `Admin · ${problem.data?.title ?? 'Problem'}`)

  const invalid = isNew
    ? !(Number.isInteger(contestId) && contestId > 0)
    : !(Number.isInteger(problemId) && problemId > 0)
  if (invalid || statusOf(problem.error) === 404 || statusOf(contest.error) === 404)
    return <NotFoundPage />

  const loading = (!isNew && problem.isLoading) || (isNew && siblings.isLoading)
  const error = problem.error ?? siblings.error
  const nextPosition = (siblings.data ?? []).reduce((m, p) => Math.max(m, p.position), 0) + 1

  return (
    <>
      <nav aria-label="Breadcrumb">
        <ol className="breadcrumbs">
          <li>
            <Link to="/admin">Admin</Link>
          </li>
          {contestId > 0 && (
            <li>
              <Link to={`/admin/contests/${contestId}`}>{contest.data?.title ?? 'Contest'}</Link>
            </li>
          )}
          <li aria-current="page">{isNew ? 'New problem' : (problem.data?.title ?? 'Problem')}</li>
        </ol>
      </nav>
      <div className="page-header">
        <h1>{isNew ? 'New problem' : `Edit problem ${problem.data?.label ?? ''}`}</h1>
        {!isNew && problem.data && (
          <div className="row">
            <Link className={buttonClass('secondary')} to={`/problems/${problem.data.id}`}>
              Open problem page
            </Link>
            <Rejudge problemId={problem.data.id} />
          </div>
        )}
      </div>
      {loading ? (
        <LoadingBlock label="Loading problem" lines={6} />
      ) : error ? (
        <ErrorState
          message={errorMessage(error)}
          onRetry={() => void (isNew ? siblings.refetch() : problem.refetch())}
        />
      ) : (
        <div className="stack">
          <ProblemForm
            key={problem.data?.updatedAt ?? 'new'}
            contestId={contestId}
            problem={problem.data}
            nextPosition={nextPosition}
          />
          {problem.data && (
            <section className="card" aria-labelledby="tests-heading">
              <h2 id="tests-heading" className="card__title">
                Tests
              </h2>
              <TestCaseEditor problemId={problem.data.id} />
            </section>
          )}
        </div>
      )}
    </>
  )
}
