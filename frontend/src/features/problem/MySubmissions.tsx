import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { useSubmissionsQuery } from '@/api/endpoints'
import { useSession } from '@/features/auth/session'
import { SubmissionDialog } from '@/features/submissions/SubmissionDialog'
import { SubmissionsTable } from '@/features/submissions/SubmissionsTable'
import { errorMessage } from '@/lib/errors'
import { loginPath } from '@/lib/redirect'
import { Alert, EmptyState, ErrorState, LoadingBlock } from '@/components/ui/Feedback'
import { Pagination } from '@/components/ui/Pagination'

export function MySubmissions({ problemId }: { problemId: number }) {
  const { user } = useSession()
  const location = useLocation()
  const [page, setPage] = useState(0)
  const [open, setOpen] = useState<number | null>(null)
  const { data, error, isLoading, isError, refetch } = useSubmissionsQuery(
    { problemId, page },
    { skip: !user },
  )

  if (!user) {
    return (
      <Alert tone="info">
        <Link to={loginPath(location.pathname)}>Log in</Link> to see your submissions.
      </Alert>
    )
  }
  if (isLoading) return <LoadingBlock label="Loading submissions" lines={3} />
  if (isError || !data)
    return <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />
  if (data.items.length === 0) {
    return (
      <EmptyState title="No submissions yet" icon="📝">
        <p>Your submissions for this problem will appear here.</p>
      </EmptyState>
    )
  }
  return (
    <>
      <SubmissionsTable
        items={data.items}
        onOpen={setOpen}
        showProblem={false}
        caption="My submissions"
      />
      <Pagination
        page={data.page}
        totalPages={data.totalPages}
        onChange={setPage}
        label="Submission pages"
      />
      <SubmissionDialog id={open} onClose={() => setOpen(null)} />
    </>
  )
}
