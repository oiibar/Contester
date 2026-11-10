import type { ProblemDetail } from '@/api/types'
import { Badge } from '@/components/ui/Feedback'
import { Markdown } from '@/components/ui/Markdown'
import { DIFFICULTY_LABELS } from '@/lib/contest'
import { formatTimeMs } from '@/lib/verdict'
import { toast } from '@/lib/toast'

const DIFFICULTY_TONE = { EASY: 'success', MEDIUM: 'warning', HARD: 'danger' } as const

function CopyButton({ text, what }: { text: string; what: string }) {
  return (
    <button
      type="button"
      className="link-button"
      aria-label={`Copy ${what}`}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text)
          toast.success(`${what[0].toUpperCase()}${what.slice(1)} copied.`)
        } catch {
          toast.error("Couldn't copy to the clipboard.")
        }
      }}
    >
      Copy
    </button>
  )
}

export function Statement({ problem }: { problem: ProblemDetail }) {
  return (
    <article>
      <div className="limits">
        <Badge tone={DIFFICULTY_TONE[problem.difficulty]}>
          {DIFFICULTY_LABELS[problem.difficulty]}
        </Badge>
        <Badge tone="info">{problem.points} points</Badge>
        <Badge>Time limit: {formatTimeMs(problem.timeLimitMs)}</Badge>
        <Badge>Memory limit: {problem.memoryLimitMb} MB</Badge>
        {problem.solved && <Badge tone="success">Solved</Badge>}
      </div>
      <section className="section">
        <Markdown>{problem.statement}</Markdown>
      </section>
      {problem.inputSpec.trim() && (
        <section className="section" aria-labelledby="input-spec">
          <h2 id="input-spec">Input</h2>
          <Markdown>{problem.inputSpec}</Markdown>
        </section>
      )}
      {problem.outputSpec.trim() && (
        <section className="section" aria-labelledby="output-spec">
          <h2 id="output-spec">Output</h2>
          <Markdown>{problem.outputSpec}</Markdown>
        </section>
      )}
      {problem.samples.length > 0 && (
        <section className="section" aria-labelledby="samples">
          <h2 id="samples">Examples</h2>
          {problem.samples.map((s, i) => (
            <div key={i} className="sample">
              <div>
                <div className="sample__head">
                  <span>Input {problem.samples.length > 1 ? i + 1 : ''}</span>
                  <CopyButton text={s.input} what={`sample input ${i + 1}`} />
                </div>
                <pre className="code-block">{s.input}</pre>
              </div>
              <div>
                <div className="sample__head">
                  <span>Output {problem.samples.length > 1 ? i + 1 : ''}</span>
                  <CopyButton text={s.output} what={`sample output ${i + 1}`} />
                </div>
                <pre className="code-block">{s.output}</pre>
              </div>
            </div>
          ))}
        </section>
      )}
    </article>
  )
}
