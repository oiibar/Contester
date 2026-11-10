import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useResendVerificationMutation, useVerifyEmailMutation } from '@/api/endpoints'
import { useSession } from '@/features/auth/session'
import { errorMessage } from '@/lib/errors'
import { usePageTitle } from '@/lib/hooks'
import { toast } from '@/lib/toast'
import { Button } from '@/components/ui/Button'
import { EmptyState, LoadingBlock } from '@/components/ui/Feedback'
import { buttonClass } from '@/components/ui/buttonClass'

type State = { kind: 'verifying' } | { kind: 'done' } | { kind: 'failed'; message: string }

export default function VerifyEmailPage() {
  usePageTitle('Verify e-mail')
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const { user } = useSession()
  const [verify] = useVerifyEmailMutation()
  const [resend, { isLoading: resending }] = useResendVerificationMutation()
  const [state, setState] = useState<State>(
    token ? { kind: 'verifying' } : { kind: 'failed', message: 'This link has no token.' },
  )
  // Tokens are single use, so never send one twice (StrictMode runs effects twice).
  const sent = useRef(false)

  useEffect(() => {
    if (!token || sent.current) return
    sent.current = true
    verify({ token })
      .unwrap()
      .then(() => setState({ kind: 'done' }))
      .catch((e: unknown) => setState({ kind: 'failed', message: errorMessage(e) }))
  }, [token, verify])

  async function onResend() {
    try {
      await resend().unwrap()
      toast.success('We sent you a new verification link.')
    } catch (e) {
      toast.error(errorMessage(e))
    }
  }

  if (state.kind === 'verifying') return <LoadingBlock label="Verifying your e-mail" lines={2} />

  if (state.kind === 'done') {
    return (
      <EmptyState
        icon="✅"
        title="E-mail verified"
        action={
          <Link className={buttonClass('primary')} to="/contests">
            Browse contests
          </Link>
        }
      >
        <p>Thanks! You can now take part in discussions.</p>
      </EmptyState>
    )
  }

  return (
    <EmptyState
      icon="✉️"
      title="We couldn't verify your e-mail"
      action={
        user && !user.emailVerified ? (
          <Button loading={resending} onClick={() => void onResend()}>
            Send a new link
          </Button>
        ) : (
          <Link className={buttonClass('secondary')} to={user ? '/settings' : '/login'}>
            {user ? 'Go to settings' : 'Log in'}
          </Link>
        )
      }
    >
      <p>{state.message} Verification links are single-use and expire after 24 hours.</p>
    </EmptyState>
  )
}
