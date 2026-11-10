import type { ReactNode } from 'react'
import type { Tone } from '@/lib/verdict'
import { Button } from './Button'

export function Spinner({
  size = 'md',
  label = 'Loading',
  decorative = false,
}: {
  size?: 'sm' | 'md' | 'lg'
  label?: string
  decorative?: boolean
}) {
  if (decorative) return <span className={`spinner spinner--${size}`} aria-hidden="true" />
  return (
    <span role="status" className="spinner-wrap">
      <span className={`spinner spinner--${size}`} aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </span>
  )
}

export function Skeleton({ className = '', lines = 1 }: { className?: string; lines?: number }) {
  return (
    <div aria-hidden="true" className="skeleton-group">
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className={`skeleton ${className}`} />
      ))}
    </div>
  )
}

/** Screen-reader announcement plus visual skeleton rows. */
export function LoadingBlock({ label = 'Loading', lines = 4 }: { label?: string; lines?: number }) {
  return (
    <div className="loading-block">
      <span role="status" className="sr-only">
        {label}
      </span>
      <Skeleton lines={lines} className="skeleton--row" />
    </div>
  )
}

export function EmptyState({
  title,
  children,
  action,
  icon = '🏁',
}: {
  title: string
  children?: ReactNode
  action?: ReactNode
  icon?: string
}) {
  return (
    <div className="empty-state">
      <div className="empty-state__icon" aria-hidden="true">
        {icon}
      </div>
      <h2 className="empty-state__title">{title}</h2>
      {children && <div className="empty-state__body">{children}</div>}
      {action && <div className="empty-state__action">{action}</div>}
    </div>
  )
}

export function ErrorState({
  message,
  onRetry,
  title = "Couldn't load this",
}: {
  message: string
  onRetry?: () => void
  title?: string
}) {
  return (
    <div className="error-state" role="alert">
      <h2 className="error-state__title">{title}</h2>
      <p>{message}</p>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  )
}

export function Alert({
  tone = 'info',
  children,
  action,
}: {
  tone?: Tone
  children: ReactNode
  action?: ReactNode
}) {
  return (
    <div className={`alert alert--${tone}`} role={tone === 'danger' ? 'alert' : 'status'}>
      <div className="alert__body">{children}</div>
      {action && <div className="alert__action">{action}</div>}
    </div>
  )
}

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`badge badge--${tone}`}>{children}</span>
}
