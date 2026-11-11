import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useAdminContestsQuery, useDeleteContestMutation } from '@/api/endpoints'
import type { AdminContest } from '@/api/types'
import { StatusBadge } from '@/features/contests/ContestCard'
import { errorMessage } from '@/lib/errors'
import { usePageTitle } from '@/lib/hooks'
import { formatDateTime } from '@/lib/time'
import { toast } from '@/lib/toast'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/Dialog'
import { Badge, EmptyState, ErrorState, LoadingBlock } from '@/components/ui/Feedback'
import { Pagination } from '@/components/ui/Pagination'
import { buttonClass } from '@/components/ui/buttonClass'

export default function AdminContestsPage() {
  usePageTitle('Admin · Contests')
  const [params, setParams] = useSearchParams()
  const page = Math.max(0, Number(params.get('page') ?? '0') || 0)
  const { data, error, isLoading, isError, isFetching, refetch } = useAdminContestsQuery({ page })
  const [remove, removing] = useDeleteContestMutation()
  const [toDelete, setToDelete] = useState<AdminContest | null>(null)

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Administration</h1>
          <p>All contests, including unpublished drafts.</p>
        </div>
        <Link className={buttonClass('primary')} to="/admin/contests/new">
          New contest
        </Link>
      </div>

      {isLoading ? (
        <LoadingBlock label="Loading contests" lines={6} />
      ) : isError || !data ? (
        <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />
      ) : data.items.length === 0 ? (
        <EmptyState
          title="No contests yet"
          action={
            <Link className={buttonClass('primary')} to="/admin/contests/new">
              Create the first contest
            </Link>
          }
        />
      ) : (
        <>
          <div className="card card--flush" aria-busy={isFetching}>
            <div className="table-wrap">
              <table className="table">
                <caption className="sr-only">Contests</caption>
                <thead>
                  <tr>
                    <th scope="col">Title</th>
                    <th scope="col">Status</th>
                    <th scope="col">Starts</th>
                    <th scope="col" className="num">
                      Problems
                    </th>
                    <th scope="col" className="num">
                      Participants
                    </th>
                    <th scope="col">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <Link to={`/admin/contests/${c.id}`}>{c.title}</Link>
                      </td>
                      <td>
                        <div className="row">
                          <StatusBadge startsAt={c.startsAt} endsAt={c.endsAt} />
                          {!c.published && <Badge tone="warning">Draft</Badge>}
                        </div>
                      </td>
                      <td className="nowrap">{formatDateTime(c.startsAt)}</td>
                      <td className="num">{c.problemCount}</td>
                      <td className="num">{c.participantCount}</td>
                      <td>
                        <div className="row" style={{ justifyContent: 'flex-end' }}>
                          {c.published && (
                            <Link className={buttonClass('ghost', 'sm')} to={`/contests/${c.id}`}>
                              View
                            </Link>
                          )}
                          <Link
                            className={buttonClass('secondary', 'sm')}
                            to={`/admin/contests/${c.id}`}
                          >
                            Edit
                          </Link>
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={`Delete ${c.title}`}
                            onClick={() => setToDelete(c)}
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
          </div>
          <Pagination
            page={data.page}
            totalPages={data.totalPages}
            onChange={(p) => setParams(p ? { page: String(p) } : {})}
            label="Contest pages"
          />
        </>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        title={`Delete “${toDelete?.title ?? ''}”?`}
        description="Its problems, tests and all submissions are deleted too. This cannot be undone."
        confirmLabel="Delete contest"
        loading={removing.isLoading}
        onClose={() => setToDelete(null)}
        onConfirm={async () => {
          if (!toDelete) return
          try {
            await remove(toDelete.id).unwrap()
            toast.success('Contest deleted.')
            setToDelete(null)
          } catch (e) {
            toast.error(errorMessage(e))
          }
        }}
      />
    </>
  )
}
