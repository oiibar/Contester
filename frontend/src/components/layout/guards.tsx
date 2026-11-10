import type { ReactNode } from 'react'
import { Navigate, Outlet, useLocation, useSearchParams } from 'react-router'
import { useSession } from '@/features/auth/session'
import { loginPath, safeRedirect } from '@/lib/redirect'
import { ErrorState, LoadingBlock } from '@/components/ui/Feedback'
import { NotFoundPage } from '@/pages/NotFoundPage'

function SessionGate({ children }: { children: () => ReactNode }) {
  const { loading, error, refetch } = useSession()
  if (loading) return <LoadingBlock label="Checking your session" />
  if (error)
    return (
      <ErrorState
        message="We couldn't check whether you're logged in."
        onRetry={() => void refetch()}
      />
    )
  return <>{children()}</>
}

/** Sends logged-out visitors to /login?redirect=<current page>. */
export function RequireAuth() {
  const { user } = useSession()
  const location = useLocation()
  return (
    <SessionGate>
      {() =>
        user ? <Outlet /> : <Navigate to={loginPath(location.pathname + location.search)} replace />
      }
    </SessionGate>
  )
}

/** Admin pages look like they do not exist to everyone else. */
export function RequireAdmin() {
  const { user, isAdmin } = useSession()
  const location = useLocation()
  return (
    <SessionGate>
      {() => {
        if (!user) return <Navigate to={loginPath(location.pathname + location.search)} replace />
        return isAdmin ? <Outlet /> : <NotFoundPage />
      }}
    </SessionGate>
  )
}

/** Login and signup redirect away when already logged in. */
export function GuestOnly() {
  const { user } = useSession()
  const [params] = useSearchParams()
  return (
    <SessionGate>
      {() => (user ? <Navigate to={safeRedirect(params.get('redirect'))} replace /> : <Outlet />)}
    </SessionGate>
  )
}
