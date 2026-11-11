import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { useProblemQuery } from '@/api/endpoints'
import { Discussion } from '@/features/problem/Discussion'
import { EditorPanel } from '@/features/problem/EditorPanel'
import { MySubmissions } from '@/features/problem/MySubmissions'
import { Statement } from '@/features/problem/Statement'
import { errorMessage, statusOf } from '@/lib/errors'
import { usePageTitle } from '@/lib/hooks'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback'
import { TabPanel, Tabs } from '@/components/ui/Tabs'
import { buttonClass } from '@/components/ui/buttonClass'
import { NotFoundPage } from './NotFoundPage'

type TabKey = 'statement' | 'submissions' | 'discussion'

const TABS: { key: TabKey; label: string }[] = [
  { key: 'statement', label: 'Problem' },
  { key: 'submissions', label: 'My submissions' },
  { key: 'discussion', label: 'Discussion' },
]

export default function ProblemPage() {
  const id = Number(useParams().id)
  const valid = Number.isInteger(id) && id > 0
  const { data, error, isLoading, isError, refetch } = useProblemQuery(id, { skip: !valid })
  const [tab, setTab] = useState<TabKey>('statement')
  usePageTitle(data ? `${data.label}. ${data.title}` : 'Problem')

  if (!valid) return <NotFoundPage />
  if (statusOf(error) === 404) {
    // Problems are hidden until their contest starts.
    return (
      <EmptyState
        icon="🔒"
        title="This problem isn't available"
        action={
          <Link className={buttonClass('primary')} to="/contests">
            Browse contests
          </Link>
        }
      >
        <p>It doesn&apos;t exist, or its contest hasn&apos;t started yet.</p>
      </EmptyState>
    )
  }
  if (isLoading) {
    return (
      <div className="workspace" aria-busy="true">
        <span role="status" className="sr-only">
          Loading problem
        </span>
        <div className="card">
          <Skeleton className="skeleton--title" />
          <div style={{ height: 16 }} />
          <Skeleton lines={8} />
        </div>
        <div className="card">
          <Skeleton lines={10} />
        </div>
      </div>
    )
  }
  if (isError || !data)
    return <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />

  return (
    <>
      <nav aria-label="Breadcrumb">
        <ol className="breadcrumbs">
          <li>
            <Link to="/contests">Contests</Link>
          </li>
          <li>
            <Link to={`/contests/${data.contestId}`}>{data.contestTitle}</Link>
          </li>
          <li aria-current="page">Problem {data.label}</li>
        </ol>
      </nav>
      <h1>
        {data.label}. {data.title}
      </h1>
      <div className="workspace">
        <div className="workspace__pane card">
          <Tabs
            tabs={TABS}
            active={tab}
            onChange={setTab}
            label="Problem sections"
            idBase="problem"
          />
          <TabPanel idBase="problem" tabKey={tab}>
            {tab === 'statement' && <Statement problem={data} />}
            {tab === 'submissions' && <MySubmissions problemId={data.id} />}
            {tab === 'discussion' && <Discussion problemId={data.id} />}
          </TabPanel>
        </div>
        <div className="workspace__pane">
          <EditorPanel key={data.id} problem={data} />
        </div>
      </div>
    </>
  )
}
