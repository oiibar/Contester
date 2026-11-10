import { Link } from 'react-router'
import { useContestsQuery } from '@/api/endpoints'
import { useSession } from '@/features/auth/session'
import { usePageTitle } from '@/lib/hooks'
import { buttonClass } from '@/components/ui/buttonClass'
import { ContestCard } from '@/features/contests/ContestCard'

const SAMPLE = `# A. Sum of two numbers
a, b = map(int, input().split())
print(a + b)

✔ Accepted · 12/12 tests · 31 ms`

const FEATURES = [
  {
    title: 'Live contests',
    body: 'Timed rounds with a live scoreboard, penalties and per-problem results.',
  },
  {
    title: 'Four languages',
    body: 'Write Python, JavaScript, Java or C++ in a full code editor in the browser.',
  },
  {
    title: 'Instant feedback',
    body: 'Run on custom input, then submit and watch every test get judged.',
  },
  {
    title: 'Practice anytime',
    body: 'Past contests stay open for practice and count towards your global rating.',
  },
]

function LiveNow() {
  const { data } = useContestsQuery({ status: 'ONGOING', size: 3 })
  if (!data?.items.length) return null
  return (
    <section className="section" aria-labelledby="live-heading">
      <div className="page-header">
        <h2 id="live-heading">Happening now</h2>
        <Link to="/contests?status=ongoing">All ongoing contests</Link>
      </div>
      <div className="grid grid--cards">
        {data.items.map((c) => (
          <ContestCard key={c.id} contest={c} />
        ))}
      </div>
    </section>
  )
}

export default function HomePage() {
  usePageTitle(undefined)
  const { user } = useSession()
  return (
    <>
      <section className="hero">
        <div>
          <h1 className="hero__title">
            Solve problems. <em>Compete.</em> Get better.
          </h1>
          <p className="hero__lead">
            Contester runs programming contests with an online judge. Join a round, write your
            solution in the browser and get a verdict in seconds.
          </p>
          <div className="row">
            <Link className={buttonClass('primary', 'lg')} to="/contests">
              Browse contests
            </Link>
            {!user && (
              <Link className={buttonClass('secondary', 'lg')} to="/signup">
                Create a free account
              </Link>
            )}
          </div>
        </div>
        <pre className="hero__code" aria-label="Example of an accepted solution">
          {SAMPLE}
        </pre>
      </section>
      <LiveNow />
      <section className="features" aria-label="Features">
        {FEATURES.map((f) => (
          <div key={f.title} className="card">
            <h2>{f.title}</h2>
            <p>{f.body}</p>
          </div>
        ))}
      </section>
    </>
  )
}
