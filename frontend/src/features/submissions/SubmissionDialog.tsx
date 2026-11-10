import { Link } from 'react-router'
import { useSubmissionQuery } from '@/api/endpoints'
import { Dialog } from '@/components/ui/Dialog'
import { Button } from '@/components/ui/Button'
import { ErrorState, LoadingBlock } from '@/components/ui/Feedback'
import { errorMessage } from '@/lib/errors'
import { formatDateTime } from '@/lib/time'
import { toast } from '@/lib/toast'
import { SubmissionResult } from './SubmissionResult'

/** Source code and verdict details of one submission. */
export function SubmissionDialog({ id, onClose }: { id: number | null; onClose: () => void }) {
  const { data, error, isFetching, isError, refetch } = useSubmissionQuery(id ?? 0, {
    skip: id === null,
  })

  async function copy() {
    if (!data?.sourceCode) return
    try {
      await navigator.clipboard.writeText(data.sourceCode)
      toast.success('Source code copied.')
    } catch {
      toast.error("Couldn't copy to the clipboard.")
    }
  }

  return (
    <Dialog
      open={id !== null}
      onClose={onClose}
      size="lg"
      title={id !== null ? `Submission #${id}` : 'Submission'}
      footer={
        <>
          {data?.sourceCode && (
            <Button variant="secondary" onClick={() => void copy()}>
              Copy code
            </Button>
          )}
          <Button onClick={onClose}>Close</Button>
        </>
      }
    >
      {isError ? (
        <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />
      ) : !data || (isFetching && data.id !== id) ? (
        <LoadingBlock label="Loading submission" lines={3} />
      ) : (
        <div className="stack">
          <p className="muted" style={{ margin: 0 }}>
            <Link to={`/problems/${data.problemId}`} onClick={onClose}>
              {data.problemLabel}. {data.problemTitle}
            </Link>{' '}
            · {data.language} · {formatDateTime(data.createdAt)}
            {!data.inContest && ' · practice'}
          </p>
          <SubmissionResult submission={data} />
          {data.sourceCode !== undefined && (
            <div>
              <div className="sample__head">Source code</div>
              <pre className="code-block" style={{ maxHeight: 420 }}>
                {data.sourceCode}
              </pre>
            </div>
          )}
        </div>
      )}
    </Dialog>
  )
}
