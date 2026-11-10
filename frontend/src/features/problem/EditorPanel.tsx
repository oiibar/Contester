import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { useLanguagesQuery, useRunCodeMutation, useSubmitMutation } from '@/api/endpoints'
import type { Language, LanguageInfo, ProblemDetail, RunResult } from '@/api/types'
import { useSession } from '@/features/auth/session'
import { SubmissionResult } from '@/features/submissions/SubmissionResult'
import { useSubmissionPoller } from '@/features/submissions/useSubmissionPoller'
import { clearDraft, loadDraft, loadLanguage, saveDraft, saveLanguage } from '@/lib/drafts'
import { errorMessage } from '@/lib/errors'
import { loginPath } from '@/lib/redirect'
import { isNetworkError, newRequestId } from '@/lib/requestId'
import { formatTimeMs, isPending, RUN_STATUS } from '@/lib/verdict'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/Dialog'
import { Alert, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { SelectField, TextArea } from '@/components/ui/Field'
import { buttonClass } from '@/components/ui/buttonClass'

const CodeEditor = lazy(() => import('@/features/editor/CodeEditor'))

const MAX_SOURCE = 64 * 1024

interface PendingSubmit {
  clientRequestId: string
  language: Language
  sourceCode: string
}

function RunOutput({ result }: { result: RunResult }) {
  const s = RUN_STATUS[result.status]
  return (
    <div className="stack" aria-live="polite">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <strong className={`verdict verdict--${s.tone}`} data-testid="run-status">
          {s.label}
        </strong>
        <span className="muted">
          {formatTimeMs(result.timeMs)}
          {result.exitCode !== null && ` · exit code ${result.exitCode}`}
        </span>
      </div>
      {result.compileOutput && (
        <div>
          <div className="sample__head">Compiler output</div>
          <pre className="code-block">{result.compileOutput}</pre>
        </div>
      )}
      <div>
        <div className="sample__head">Output</div>
        <pre className="code-block" data-testid="run-stdout">
          {result.stdout || '(no output)'}
        </pre>
      </div>
      {result.stderr && (
        <div>
          <div className="sample__head">Error output</div>
          <pre className="code-block">{result.stderr}</pre>
        </div>
      )}
    </div>
  )
}

function pickLanguage(list: LanguageInfo[]): Language {
  const saved = loadLanguage()
  return list.find((l) => l.id === saved)?.id ?? list[0].id
}

export function EditorPanel({
  problem,
  onSubmitted,
}: {
  problem: ProblemDetail
  onSubmitted?: () => void
}) {
  const { user } = useSession()
  const location = useLocation()
  const languages = useLanguagesQuery()
  const list = useMemo(() => languages.data ?? [], [languages.data])
  const [language, setLanguage] = useState<Language | null>(null)
  const [code, setCode] = useState('')
  const [input, setInput] = useState(problem.samples[0]?.input ?? '')
  const [output, setOutput] = useState<'run' | 'submission' | null>(null)
  const [runResult, setRunResult] = useState<RunResult | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [retry, setRetry] = useState<PendingSubmit | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const [run, runState] = useRunCodeMutation()
  const [submit, submitState] = useSubmitMutation()
  const { submission, pollError, track, resume, clear } = useSubmissionPoller()
  const info = list.find((l) => l.id === language)

  // Pick the language once /languages arrives, then load its draft.
  useEffect(() => {
    if (language || !list.length) return
    const lang = pickLanguage(list)
    setLanguage(lang)
    setCode(loadDraft(problem.id, lang) ?? list.find((l) => l.id === lang)?.template ?? '')
  }, [list, language, problem.id])

  // Save drafts shortly after typing stops.
  const draftTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => {
    if (!language || !info) return
    if (draftTimer.current) clearTimeout(draftTimer.current)
    draftTimer.current = setTimeout(() => {
      if (code === info.template) clearDraft(problem.id, language)
      else saveDraft(problem.id, language, code)
    }, 400)
    return () => {
      if (draftTimer.current) clearTimeout(draftTimer.current)
    }
  }, [code, language, info, problem.id])

  function changeLanguage(next: Language) {
    if (!language) return
    if (code !== info?.template) saveDraft(problem.id, language, code)
    setLanguage(next)
    saveLanguage(next)
    setCode(loadDraft(problem.id, next) ?? list.find((l) => l.id === next)?.template ?? '')
  }

  const tooLong = new Blob([code]).size > MAX_SOURCE
  const busy = runState.isLoading || submitState.isLoading
  const judging = submission ? isPending(submission.status) : false

  const doRun = useCallback(async () => {
    if (!user || !language || busy || tooLong) return
    setActionError(null)
    setOutput('run')
    try {
      const result = await run({
        problemId: problem.id,
        language,
        sourceCode: code,
        input,
      }).unwrap()
      setRunResult(result)
    } catch (e) {
      setRunResult(null)
      setActionError(errorMessage(e))
    }
  }, [user, language, busy, tooLong, run, problem.id, code, input])

  const send = useCallback(
    async (payload: PendingSubmit) => {
      setActionError(null)
      setRetry(null)
      setOutput('submission')
      clear()
      try {
        const s = await submit({ problemId: problem.id, ...payload }).unwrap()
        track(s)
        onSubmitted?.()
      } catch (e) {
        setActionError(errorMessage(e))
        // Without a response we can't know whether the server got it, so a
        // retry must reuse the key to avoid a duplicate submission.
        if (isNetworkError(e)) setRetry(payload)
      }
    },
    [submit, problem.id, track, clear, onSubmitted],
  )

  const doSubmit = useCallback(() => {
    if (!user || !language || busy || tooLong || judging) return
    void send({ clientRequestId: newRequestId(), language, sourceCode: code })
  }, [user, language, busy, tooLong, judging, send, code])

  // Shortcuts outside the editor too (Monaco handles its own).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.key !== 'Enter' || !(e.ctrlKey || e.metaKey)) return
      e.preventDefault()
      if (e.shiftKey) doSubmit()
      else void doRun()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [doRun, doSubmit])

  if (languages.isError) {
    return (
      <ErrorState
        title="Couldn't load the editor"
        message={errorMessage(languages.error)}
        onRetry={() => void languages.refetch()}
      />
    )
  }

  return (
    <section className="card" aria-label="Code editor">
      <div className="editor-toolbar">
        {language ? (
          <SelectField
            label="Language"
            value={language}
            onChange={(e) => changeLanguage(e.target.value as Language)}
            options={list.map((l) => ({ value: l.id, label: `${l.name} (${l.version})` }))}
          />
        ) : (
          <Skeleton className="skeleton--row" />
        )}
        <Button
          variant="ghost"
          size="sm"
          disabled={!info || code === info.template}
          onClick={() => setConfirmReset(true)}
        >
          Reset code
        </Button>
      </div>

      <div className="editor-frame">
        {info ? (
          <Suspense
            fallback={
              <div style={{ padding: 16 }}>
                <span role="status" className="sr-only">
                  Loading editor
                </span>
                <Skeleton lines={8} />
              </div>
            }
          >
            <CodeEditor
              value={code}
              onChange={setCode}
              language={info.monaco}
              label={`Source code (${info.name})`}
              onRun={() => void doRun()}
              onSubmit={doSubmit}
            />
          </Suspense>
        ) : (
          <div style={{ padding: 16 }}>
            <span role="status" className="sr-only">
              Loading languages
            </span>
            <Skeleton lines={8} />
          </div>
        )}
      </div>
      {tooLong && (
        <p className="field__error" role="alert">
          Source code is larger than 64 KB.
        </p>
      )}

      <div className="stack" style={{ marginTop: 16 }}>
        <TextArea
          label="Custom input"
          mono
          rows={4}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          hint="Used by Run. Prefilled with the first example."
        />
        {user ? (
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span className="kbd-hint">
              <kbd>Ctrl</kbd>+<kbd>Enter</kbd> run · <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+
              <kbd>Enter</kbd> submit
            </span>
            <div className="row">
              <Button
                variant="secondary"
                loading={runState.isLoading}
                disabled={!language || busy || tooLong}
                onClick={() => void doRun()}
              >
                Run
              </Button>
              <Button
                loading={submitState.isLoading}
                disabled={!language || busy || tooLong || judging}
                onClick={doSubmit}
              >
                Submit
              </Button>
            </div>
          </div>
        ) : (
          <Alert
            tone="info"
            action={
              <Link className={buttonClass('primary', 'sm')} to={loginPath(location.pathname)}>
                Log in
              </Link>
            }
          >
            Log in to run and submit your code.
          </Alert>
        )}
        {problem.contestStatus === 'ENDED' && user && (
          <p className="muted" style={{ margin: 0, fontSize: '0.85rem' }}>
            The contest has ended. Submissions count as practice and towards your global rating.
          </p>
        )}
      </div>

      {(output || actionError) && (
        <div className="result-panel card" style={{ background: 'var(--color-surface-2)' }}>
          <h2 className="sr-only">Result</h2>
          {actionError && (
            <Alert
              tone="danger"
              action={
                retry ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={submitState.isLoading}
                    onClick={() => void send(retry)}
                  >
                    Retry
                  </Button>
                ) : undefined
              }
            >
              {actionError}
            </Alert>
          )}
          {output === 'run' && runState.isLoading && <Skeleton lines={3} />}
          {output === 'run' && !runState.isLoading && runResult && <RunOutput result={runResult} />}
          {output === 'submission' && submission && (
            <>
              <SubmissionResult submission={submission} />
              {pollError && (
                <Alert
                  tone="warning"
                  action={
                    <Button size="sm" variant="secondary" onClick={resume}>
                      Check again
                    </Button>
                  }
                >
                  Lost track of the verdict: {pollError}
                </Alert>
              )}
            </>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirmReset}
        title="Reset your code?"
        description="This replaces your code with the language template and removes the saved draft."
        confirmLabel="Reset code"
        onClose={() => setConfirmReset(false)}
        onConfirm={() => {
          if (language && info) {
            clearDraft(problem.id, language)
            setCode(info.template)
          }
          setConfirmReset(false)
        }}
      />
    </section>
  )
}
