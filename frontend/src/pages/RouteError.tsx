import { Link, isRouteErrorResponse, useRouteError } from 'react-router'
import { usePageTitle } from '@/lib/hooks'
import { buttonClass } from '@/components/ui/buttonClass'
import { NotFoundPage } from './NotFoundPage'

/** Route-level error boundary: render errors and failed lazy imports. */
export function RouteError() {
  const error = useRouteError()
  usePageTitle('Something went wrong')
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFoundPage />

  // A failed chunk load usually means a new deployment; a reload fixes it.
  const chunkError =
    error instanceof Error && /dynamically imported module|Loading chunk/i.test(error.message)

  return (
    <section className="not-found" role="alert">
      <h1>Something went wrong</h1>
      <p className="muted">
        {chunkError
          ? 'A new version of Contester is available. Reload the page to continue.'
          : 'An unexpected error occurred while showing this page.'}
      </p>
      <div className="row" style={{ justifyContent: 'center' }}>
        <button
          type="button"
          className={buttonClass('primary')}
          onClick={() => window.location.reload()}
        >
          Reload page
        </button>
        <Link className={buttonClass('secondary')} to="/">
          Go home
        </Link>
      </div>
    </section>
  )
}
