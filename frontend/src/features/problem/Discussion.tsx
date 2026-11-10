import { type FormEvent, useState } from 'react'
import { Link, useLocation } from 'react-router'
import {
  useAddCommentMutation,
  useCommentsQuery,
  useDeleteCommentMutation,
  useResendVerificationMutation,
} from '@/api/endpoints'
import type { Comment } from '@/api/types'
import { useSession } from '@/features/auth/session'
import { errorMessage } from '@/lib/errors'
import { loginPath } from '@/lib/redirect'
import { formatDateTime, formatRelative } from '@/lib/time'
import { toast } from '@/lib/toast'
import { validateLength } from '@/lib/validation'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/Dialog'
import { Alert, EmptyState, ErrorState, LoadingBlock } from '@/components/ui/Feedback'
import { TextArea } from '@/components/ui/Field'
import { Pagination } from '@/components/ui/Pagination'

const MAX_BODY = 2000

function CommentForm({
  problemId,
  parentId,
  label,
  onDone,
  focusOnMount,
}: {
  problemId: number
  parentId?: number
  label: string
  onDone?: () => void
  focusOnMount?: boolean
}) {
  const [body, setBody] = useState('')
  const [error, setError] = useState<string | undefined>()
  const [add, { isLoading }] = useAddCommentMutation()

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const err = validateLength(body.trim(), { label: 'Comment', min: 1, max: MAX_BODY })
    setError(err)
    if (err) return
    try {
      await add({ problemId, body: body.trim(), parentId }).unwrap()
      setBody('')
      onDone?.()
    } catch (e2) {
      setError(errorMessage(e2))
    }
  }

  return (
    <form className="form" onSubmit={onSubmit} noValidate>
      <TextArea
        label={label}
        rows={parentId ? 2 : 3}
        value={body}
        maxLength={MAX_BODY}
        onChange={(e) => setBody(e.target.value)}
        error={error}
        hint={`${body.length}/${MAX_BODY} characters`}
        // eslint-disable-next-line jsx-a11y/no-autofocus -- focus follows the user's "Reply" click
        autoFocus={focusOnMount}
      />
      <div className="form__actions">
        <Button type="submit" size="sm" loading={isLoading}>
          {parentId ? 'Reply' : 'Post comment'}
        </Button>
        {onDone && parentId && (
          <Button size="sm" variant="ghost" onClick={onDone}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  )
}

function CommentItem({
  comment,
  problemId,
  canPost,
  onDelete,
  isReply = false,
}: {
  comment: Comment
  problemId: number
  canPost: boolean
  onDelete: (c: Comment) => void
  isReply?: boolean
}) {
  const [replying, setReplying] = useState(false)
  return (
    <li className="comment">
      <div className="comment__head">
        <Link className="comment__author" to={`/users/${comment.author.username}`}>
          {comment.author.username}
        </Link>
        <time
          className="muted"
          dateTime={comment.createdAt}
          title={formatDateTime(comment.createdAt)}
        >
          {formatRelative(comment.createdAt)}
        </time>
      </div>
      <p style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{comment.body}</p>
      <div className="comment__actions">
        {/* Replies are one level deep: replies can't be replied to. */}
        {!isReply && canPost && (
          <button
            type="button"
            className="link-button"
            onClick={() => setReplying((v) => !v)}
            aria-expanded={replying}
          >
            Reply
          </button>
        )}
        {comment.canDelete && (
          <button
            type="button"
            className="link-button link-button--danger"
            onClick={() => onDelete(comment)}
          >
            Delete
          </button>
        )}
      </div>
      {replying && (
        <div className="comment__reply-form">
          <CommentForm
            problemId={problemId}
            parentId={comment.id}
            label={`Reply to ${comment.author.username}`}
            onDone={() => setReplying(false)}
            focusOnMount
          />
        </div>
      )}
      {comment.replies.length > 0 && (
        <ul className="comment__replies" aria-label={`Replies to ${comment.author.username}`}>
          {comment.replies.map((r) => (
            <CommentItem
              key={r.id}
              comment={r}
              problemId={problemId}
              canPost={canPost}
              onDelete={onDelete}
              isReply
            />
          ))}
        </ul>
      )}
    </li>
  )
}

export function Discussion({ problemId }: { problemId: number }) {
  const { user } = useSession()
  const location = useLocation()
  const [page, setPage] = useState(0)
  const { data, error, isLoading, isError, refetch } = useCommentsQuery({ problemId, page })
  const [remove, removing] = useDeleteCommentMutation()
  const [resend, resending] = useResendVerificationMutation()
  const [toDelete, setToDelete] = useState<Comment | null>(null)
  const canPost = Boolean(user?.emailVerified)

  return (
    <section aria-labelledby="discussion-heading">
      <h2 id="discussion-heading" className="sr-only">
        Discussion
      </h2>
      {!user ? (
        <Alert tone="info">
          <Link to={loginPath(location.pathname)}>Log in</Link> to join the discussion.
        </Alert>
      ) : !user.emailVerified ? (
        <Alert
          tone="warning"
          action={
            <Button
              size="sm"
              variant="secondary"
              loading={resending.isLoading}
              onClick={async () => {
                try {
                  await resend().unwrap()
                  toast.success('Verification e-mail sent.')
                } catch (e) {
                  toast.error(errorMessage(e))
                }
              }}
            >
              Resend e-mail
            </Button>
          }
        >
          Verify your e-mail address to post comments.
        </Alert>
      ) : (
        <CommentForm problemId={problemId} label="Add a comment" />
      )}

      {isLoading ? (
        <LoadingBlock label="Loading comments" lines={3} />
      ) : isError ? (
        <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />
      ) : !data || data.items.length === 0 ? (
        <EmptyState title="No comments yet" icon="💬">
          <p>Ask a question or share a hint. Please don&apos;t post full solutions.</p>
        </EmptyState>
      ) : (
        <>
          <ul className="comments">
            {data.items.map((c) => (
              <CommentItem
                key={c.id}
                comment={c}
                problemId={problemId}
                canPost={canPost}
                onDelete={setToDelete}
              />
            ))}
          </ul>
          <Pagination
            page={data.page}
            totalPages={data.totalPages}
            onChange={setPage}
            label="Comment pages"
          />
        </>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        title="Delete this comment?"
        description={
          toDelete?.replies.length
            ? 'The comment and its replies will be deleted. This cannot be undone.'
            : 'This cannot be undone.'
        }
        confirmLabel="Delete"
        loading={removing.isLoading}
        onClose={() => setToDelete(null)}
        onConfirm={async () => {
          if (!toDelete) return
          try {
            await remove({ id: toDelete.id, problemId }).unwrap()
            toast.success('Comment deleted.')
            setToDelete(null)
          } catch (e) {
            toast.error(errorMessage(e))
          }
        }}
      />
    </section>
  )
}
