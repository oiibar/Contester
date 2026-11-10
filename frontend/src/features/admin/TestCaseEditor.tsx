import { useEffect, useRef, useState } from 'react'
import { useSaveTestsMutation, useTestsQuery } from '@/api/endpoints'
import type { TestCase, TestCaseInput } from '@/api/types'
import { errorMessage } from '@/lib/errors'
import { toast } from '@/lib/toast'
import { Button } from '@/components/ui/Button'
import { Alert, EmptyState, ErrorState, LoadingBlock } from '@/components/ui/Feedback'
import { Checkbox, TextArea } from '@/components/ui/Field'
import { MAX_TESTS, validateTests } from './tests'

interface Row extends TestCaseInput {
  key: number
}

/**
 * Edits all tests of a problem locally; saving replaces the whole set
 * atomically (PUT /admin/problems/{id}/tests).
 */
export function TestCaseEditor({ problemId }: { problemId: number }) {
  const { data, error, isLoading, isError, refetch } = useTestsQuery(problemId)
  const [save, { isLoading: saving }] = useSaveTestsMutation()
  const [rows, setRows] = useState<Row[] | null>(null)
  const [dirty, setDirty] = useState(false)
  const [problems, setProblems] = useState<string[]>([])
  const nextKey = useRef(1)

  const toRows = (tests: TestCase[]) =>
    [...tests]
      .sort((a, b) => a.position - b.position)
      .map((t) => ({
        key: nextKey.current++,
        input: t.input,
        expectedOutput: t.expectedOutput,
        sample: t.sample,
      }))

  // Load the server copy unless the admin has unsaved edits.
  useEffect(() => {
    if (data && !dirty) setRows(toRows(data))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the server data changes
  }, [data])

  function change(next: Row[]) {
    setRows(next)
    setDirty(true)
    setProblems([])
  }

  const list = rows ?? []
  const update = (i: number, patch: Partial<TestCaseInput>) =>
    change(list.map((r, j) => (j === i ? { ...r, ...patch } : r)))
  const move = (i: number, delta: number) => {
    const j = i + delta
    if (j < 0 || j >= list.length) return
    const next = [...list]
    ;[next[i], next[j]] = [next[j], next[i]]
    change(next)
  }
  const add = () =>
    change([...list, { key: nextKey.current++, input: '', expectedOutput: '', sample: false }])
  const remove = (i: number) => change(list.filter((_, j) => j !== i))

  async function onSave() {
    const payload: TestCaseInput[] = list.map(({ input, expectedOutput, sample }) => ({
      input,
      expectedOutput,
      sample,
    }))
    const found = validateTests(payload)
    setProblems(found)
    if (found.length) return
    try {
      const saved = await save({ problemId, tests: payload }).unwrap()
      setRows(toRows(saved))
      setDirty(false)
      toast.success(`Saved ${saved.length} test${saved.length === 1 ? '' : 's'}.`)
    } catch (e) {
      setProblems([errorMessage(e)])
    }
  }

  if (isLoading) return <LoadingBlock label="Loading tests" lines={3} />
  if (isError) return <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />

  const samples = list.filter((r) => r.sample).length

  return (
    <div className="stack">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <p className="muted" style={{ margin: 0 }}>
          {list.length} test{list.length === 1 ? '' : 's'} · {samples} sample
          {samples === 1 ? '' : 's'}. Samples are shown in the statement and their results are
          visible to contestants.
        </p>
        <div className="row">
          <Button variant="secondary" size="sm" onClick={add} disabled={list.length >= MAX_TESTS}>
            Add test
          </Button>
          <Button size="sm" loading={saving} disabled={!dirty} onClick={() => void onSave()}>
            Save tests
          </Button>
        </div>
      </div>
      {dirty && <Alert tone="warning">You have unsaved changes. Saving replaces all tests.</Alert>}
      {problems.length > 0 && (
        <Alert tone="danger">
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </Alert>
      )}
      {list.length === 0 ? (
        <EmptyState
          title="No tests yet"
          icon="🧪"
          action={<Button onClick={add}>Add the first test</Button>}
        >
          <p>Problems need at least one test before anyone can be judged.</p>
        </EmptyState>
      ) : (
        <ol className="test-editor" aria-label="Tests">
          {list.map((r, i) => (
            <li key={r.key} className="test-editor__item">
              <div className="test-editor__head">
                <strong>Test {i + 1}</strong>
                <div className="row">
                  <Checkbox
                    label="Sample"
                    checked={r.sample}
                    onChange={(e) => update(i, { sample: e.target.checked })}
                  />
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Move test ${i + 1} up`}
                    disabled={i === 0}
                    onClick={() => move(i, -1)}
                  >
                    ↑
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Move test ${i + 1} down`}
                    disabled={i === list.length - 1}
                    onClick={() => move(i, 1)}
                  >
                    ↓
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Remove test ${i + 1}`}
                    onClick={() => remove(i)}
                  >
                    Remove
                  </Button>
                </div>
              </div>
              <div className="grid grid--2">
                <TextArea
                  label={`Test ${i + 1} input`}
                  mono
                  rows={4}
                  value={r.input}
                  onChange={(e) => update(i, { input: e.target.value })}
                />
                <TextArea
                  label={`Test ${i + 1} expected output`}
                  mono
                  rows={4}
                  value={r.expectedOutput}
                  onChange={(e) => update(i, { expectedOutput: e.target.value })}
                />
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
