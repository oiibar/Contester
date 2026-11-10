// Types mirror docs/api.md. Keep them in sync with the API contract.

export type Role = 'USER' | 'ADMIN'
export type Language = 'python' | 'javascript' | 'java' | 'cpp'
export type Difficulty = 'EASY' | 'MEDIUM' | 'HARD'
export type ContestStatus = 'UPCOMING' | 'ONGOING' | 'ENDED'
export type SubmissionStatus =
  | 'QUEUED'
  | 'RUNNING'
  | 'ACCEPTED'
  | 'WRONG_ANSWER'
  | 'TIME_LIMIT_EXCEEDED'
  | 'MEMORY_LIMIT_EXCEEDED'
  | 'RUNTIME_ERROR'
  | 'COMPILATION_ERROR'
  | 'INTERNAL_ERROR'

export interface Page<T> {
  items: T[]
  page: number
  size: number
  totalItems: number
  totalPages: number
}

export interface CurrentUser {
  id: number
  email: string
  username: string
  role: Role
  firstName: string | null
  lastName: string | null
  bio: string | null
  country: string | null
  emailVerified: boolean
  createdAt: string
}

export interface ProfileStats {
  points: number
  solved: number
  contests: number
  submissions: number
  acceptanceRate: number | null
  rank: number | null
}

export interface PublicProfile {
  username: string
  firstName: string | null
  lastName: string | null
  bio: string | null
  country: string | null
  createdAt: string
  stats: ProfileStats
}

export interface Activity {
  problemId: number
  problemTitle: string
  contestId: number
  contestTitle: string
  solvedAt: string
}

export interface LeaderboardRow {
  rank: number
  username: string
  country: string | null
  points: number
  solved: number
}

export interface ContestSummary {
  id: number
  title: string
  startsAt: string
  endsAt: string
  status: ContestStatus
  problemCount: number
  participantCount: number
  registered: boolean
}

export interface ProblemSummary {
  id: number
  label: string
  title: string
  points: number
  difficulty: Difficulty
  solved: boolean
  attempted: boolean
}

export interface ContestDetail extends ContestSummary {
  description: string
  problems: ProblemSummary[]
}

export interface StandingsCell {
  problemId: number
  solved: boolean
  attempts: number
  solvedAtMinute: number | null
}

export interface StandingsRow {
  rank: number
  username: string
  country: string | null
  points: number
  penaltyMinutes: number
  problems: StandingsCell[]
}

export interface Standings {
  problems: { id: number; label: string; points: number }[]
  rows: Page<StandingsRow>
}

export interface Sample {
  input: string
  output: string
}

export interface ProblemDetail {
  id: number
  contestId: number
  contestTitle: string
  contestStatus: ContestStatus
  label: string
  title: string
  points: number
  difficulty: Difficulty
  statement: string
  inputSpec: string
  outputSpec: string
  timeLimitMs: number
  memoryLimitMb: number
  samples: Sample[]
  solved: boolean
}

export interface TestResult {
  position: number
  sample: boolean
  verdict: SubmissionStatus
  timeMs: number | null
  input?: string
  expectedOutput?: string
  actualOutput?: string
}

export interface Submission {
  id: number
  problemId: number
  problemLabel: string
  problemTitle: string
  contestId: number
  username: string
  language: Language
  status: SubmissionStatus
  passedCount: number
  totalCount: number
  failedTest: number | null
  timeMs: number | null
  compileOutput: string | null
  inContest: boolean
  createdAt: string
  judgedAt: string | null
  sourceCode?: string
  results?: TestResult[]
}

export interface RunResult {
  status:
    'OK' | 'COMPILATION_ERROR' | 'RUNTIME_ERROR' | 'TIME_LIMIT_EXCEEDED' | 'MEMORY_LIMIT_EXCEEDED'
  stdout: string
  stderr: string
  compileOutput: string | null
  exitCode: number | null
  timeMs: number | null
}

export interface LanguageInfo {
  id: Language
  name: string
  version: string
  monaco: string
  template: string
}

export interface Comment {
  id: number
  author: { username: string }
  body: string
  createdAt: string
  updatedAt: string
  canDelete: boolean
  replies: Comment[]
}

export interface ContestInput {
  title: string
  description: string
  startsAt: string
  endsAt: string
  published: boolean
}

export interface AdminContest extends ContestInput {
  id: number
  status: ContestStatus
  problemCount: number
  participantCount: number
  createdAt: string
  updatedAt: string
}

export interface ProblemInput {
  title: string
  statement: string
  inputSpec: string
  outputSpec: string
  timeLimitMs: number
  memoryLimitMb: number
  points: number
  difficulty: Difficulty
  position: number
}

export interface AdminProblem extends ProblemInput {
  id: number
  contestId: number
  label: string
  testCount: number
  sampleCount: number
  createdAt: string
  updatedAt: string
}

export interface TestCaseInput {
  input: string
  expectedOutput: string
  sample: boolean
}

export interface TestCase extends TestCaseInput {
  id: number
  position: number
}

/** RFC 9457 problem details as returned by the API. */
export interface ProblemDetails {
  type?: string
  title?: string
  status?: number
  detail?: string
  instance?: string
  requestId?: string
  errors?: { field: string; message: string }[]
  /** Added client-side from the Retry-After header on 429 responses. */
  retryAfter?: number
}
