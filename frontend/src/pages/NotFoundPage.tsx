import { Link } from 'react-router'
import { usePageTitle } from '@/lib/hooks'
import { buttonClass } from '@/components/ui/buttonClass'

export function NotFoundPage() {
  usePageTitle('Page not found')
  return (
    <section className="not-found">
      <p className="not-found__code" aria-hidden="true">
        404
      </p>
      <h1>Page not found</h1>
      <p className="muted">The page you are looking for doesn&apos;t exist or was moved.</p>
      <div className="row" style={{ justifyContent: 'center' }}>
        <Link className={buttonClass('primary')} to="/">
          Go home
        </Link>
        <Link className={buttonClass('secondary')} to="/contests">
          Browse contests
        </Link>
      </div>
    </section>
  )
}

export default NotFoundPage
