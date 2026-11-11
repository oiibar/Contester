import { type FormEvent, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useContestsQuery } from '@/api/endpoints'
import { STATUS_TABS, tabFor } from '@/lib/contest'
import { errorMessage } from '@/lib/errors'
import { usePageTitle } from '@/lib/hooks'
import { ContestCard } from '@/features/contests/ContestCard'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { TextField } from '@/components/ui/Field'
import { Pagination } from '@/components/ui/Pagination'
import { Button } from '@/components/ui/Button'

const EMPTY_COPY = {
  ongoing: ['No contests are running right now', 'Check the upcoming contests to plan ahead.'],
  upcoming: ['No upcoming contests yet', 'New rounds are announced here. Check back soon.'],
  past: ['No past contests', 'Finished contests show up here and stay open for practice.'],
} as const

export default function ContestsPage() {
  usePageTitle('Contests')
  const [params, setParams] = useSearchParams()
  const tab = tabFor(params.get('status'))
  const q = params.get('q') ?? ''
  const page = Math.max(0, Number(params.get('page') ?? '0') || 0)
  const [search, setSearch] = useState(q)
  useEffect(() => setSearch(q), [q])

  const { data, error, isLoading, isFetching, isError, refetch } = useContestsQuery({
    status: tab.status,
    q: q || undefined,
    page,
  })

  function update(next: Record<string, string | null>) {
    const p = new URLSearchParams(params)
    for (const [k, v] of Object.entries(next)) {
      if (v === null || v === '') p.delete(k)
      else p.set(k, v)
    }
    setParams(p)
  }

  function onSearch(e: FormEvent) {
    e.preventDefault()
    update({ q: search.trim() || null, page: null })
  }

  const [emptyTitle, emptyBody] = EMPTY_COPY[tab.key]

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Contests</h1>
          <p>Join a live round, register for an upcoming one or practise on past problems.</p>
        </div>
      </div>
      <div className="toolbar">
        <nav className="tabs" aria-label="Contest status">
          {STATUS_TABS.map((t) => (
            <Link
              key={t.key}
              className="tabs__tab"
              to={`?status=${t.key}${q ? `&q=${encodeURIComponent(q)}` : ''}`}
              aria-current={t.key === tab.key ? 'page' : undefined}
            >
              {t.label}
            </Link>
          ))}
        </nav>
        <form role="search" className="row" onSubmit={onSearch}>
          <TextField
            label="Search contests"
            hideLabel
            type="search"
            placeholder="Search by title"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            maxLength={100}
          />
          <Button type="submit" variant="secondary">
            Search
          </Button>
        </form>
      </div>

      {isLoading ? (
        <div className="grid grid--cards" aria-busy="true">
          <span role="status" className="sr-only">
            Loading contests
          </span>
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="skeleton--card" />
          ))}
        </div>
      ) : isError ? (
        <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          title={q ? `No contests match “${q}”` : emptyTitle}
          action={
            q ? (
              <Button variant="secondary" onClick={() => update({ q: null, page: null })}>
                Clear search
              </Button>
            ) : undefined
          }
        >
          <p>{q ? 'Try a different search term or another tab.' : emptyBody}</p>
        </EmptyState>
      ) : (
        <div aria-busy={isFetching}>
          <p className="sr-only" role="status">
            {data.totalItems} contest{data.totalItems === 1 ? '' : 's'} found
          </p>
          <div className="grid grid--cards">
            {data.items.map((c) => (
              <ContestCard key={c.id} contest={c} headingLevel={2} />
            ))}
          </div>
          <Pagination
            page={data.page}
            totalPages={data.totalPages}
            onChange={(p) => update({ page: p ? String(p) : null })}
            label="Contest pages"
          />
        </div>
      )}
    </>
  )
}
