import { api } from './baseApi'
import type {
  Activity,
  AdminContest,
  AdminProblem,
  Comment,
  ContestDetail,
  ContestInput,
  ContestStatus,
  ContestSummary,
  CurrentUser,
  Language,
  LanguageInfo,
  LeaderboardRow,
  Page,
  ProblemDetail,
  ProblemInput,
  PublicProfile,
  RunResult,
  Standings,
  Submission,
  TestCase,
  TestCaseInput,
} from './types'

export interface PageArgs {
  page?: number
  size?: number
}

/** Drops undefined/empty values so they never appear in the query string. */
export function params(obj: Record<string, string | number | boolean | null | undefined>) {
  const out: Record<string, string | number | boolean> = {}
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined && v !== null && v !== '') out[k] = v
  }
  return out
}

/** Data that depends on who is logged in; refreshed after login and logout. */
export const SESSION_TAGS = [
  'Contest',
  'Contests',
  'Problem',
  'Submission',
  'Submissions',
  'Comments',
  'Standings',
  'Profile',
  'Leaderboard',
  'AdminContest',
  'AdminProblem',
  'Tests',
] as const

export const endpoints = api.injectEndpoints({
  endpoints: (b) => ({
    // ---- Session -----------------------------------------------------------
    me: b.query<CurrentUser | null, void>({
      // A 401 simply means "logged out", not an error.
      async queryFn(_arg, _api, _extra, baseQuery) {
        const res = await baseQuery('/auth/me')
        if (res.error?.status === 401) return { data: null }
        if (res.error) return { error: res.error }
        return { data: res.data as CurrentUser }
      },
      providesTags: ['Me'],
    }),
    login: b.mutation<CurrentUser, { email: string; password: string }>({
      query: (body) => ({ url: '/auth/login', method: 'POST', body }),
    }),
    register: b.mutation<CurrentUser, { email: string; username: string; password: string }>({
      query: (body) => ({ url: '/auth/register', method: 'POST', body }),
    }),
    logout: b.mutation<void, void>({
      query: () => ({ url: '/auth/logout', method: 'POST' }),
    }),
    logoutAll: b.mutation<void, void>({
      query: () => ({ url: '/auth/logout-all', method: 'POST' }),
    }),
    verifyEmail: b.mutation<void, { token: string }>({
      query: (body) => ({ url: '/auth/verify-email', method: 'POST', body }),
      invalidatesTags: ['Me'],
    }),
    resendVerification: b.mutation<void, void>({
      query: () => ({ url: '/auth/verify-email/resend', method: 'POST' }),
    }),
    forgotPassword: b.mutation<void, { email: string }>({
      query: (body) => ({ url: '/auth/password/forgot', method: 'POST', body }),
    }),
    resetPassword: b.mutation<void, { token: string; password: string }>({
      query: (body) => ({ url: '/auth/password/reset', method: 'POST', body }),
    }),

    // ---- Account -----------------------------------------------------------
    updateProfile: b.mutation<
      CurrentUser,
      Partial<Pick<CurrentUser, 'username' | 'firstName' | 'lastName' | 'bio' | 'country'>>
    >({
      query: (body) => ({ url: '/me', method: 'PATCH', body }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        const { data } = await queryFulfilled
        dispatch(endpoints.util.upsertQueryData('me', undefined, data))
      },
      invalidatesTags: ['Profile', 'Leaderboard', 'Standings', 'Comments'],
    }),
    changePassword: b.mutation<void, { currentPassword: string; newPassword: string }>({
      query: (body) => ({ url: '/me/password', method: 'POST', body }),
    }),
    deleteAccount: b.mutation<void, { password: string }>({
      query: (body) => ({ url: '/me', method: 'DELETE', body }),
    }),

    // ---- Users ---------------------------------------------------------------
    profile: b.query<PublicProfile, string>({
      query: (username) => `/users/${encodeURIComponent(username)}`,
      providesTags: (_r, _e, username) => [{ type: 'Profile', id: username }],
    }),
    activity: b.query<Activity[], { username: string; limit?: number }>({
      query: ({ username, limit = 10 }) => ({
        url: `/users/${encodeURIComponent(username)}/activity`,
        params: { limit },
      }),
      providesTags: (_r, _e, { username }) => [{ type: 'Profile', id: username }],
    }),
    leaderboard: b.query<Page<LeaderboardRow>, PageArgs & { country?: string }>({
      query: ({ page = 0, size = 25, country }) => ({
        url: '/leaderboard',
        params: params({ page, size, country }),
      }),
      providesTags: ['Leaderboard'],
    }),

    // ---- Contests ----------------------------------------------------------
    contests: b.query<Page<ContestSummary>, PageArgs & { status: ContestStatus; q?: string }>({
      query: ({ status, q, page = 0, size = 12 }) => ({
        url: '/contests',
        params: params({ status, q, page, size }),
      }),
      providesTags: ['Contests'],
    }),
    contest: b.query<ContestDetail, number>({
      query: (id) => `/contests/${id}`,
      providesTags: (_r, _e, id) => [{ type: 'Contest', id }],
    }),
    registerForContest: b.mutation<ContestSummary, number>({
      query: (id) => ({ url: `/contests/${id}/registration`, method: 'PUT' }),
      invalidatesTags: (_r, _e, id) => [{ type: 'Contest', id }, 'Contests', 'Standings'],
    }),
    unregisterFromContest: b.mutation<void, number>({
      query: (id) => ({ url: `/contests/${id}/registration`, method: 'DELETE' }),
      invalidatesTags: (_r, _e, id) => [{ type: 'Contest', id }, 'Contests', 'Standings'],
    }),
    standings: b.query<Standings, PageArgs & { contestId: number }>({
      query: ({ contestId, page = 0, size = 50 }) => ({
        url: `/contests/${contestId}/standings`,
        params: { page, size },
      }),
      providesTags: (_r, _e, { contestId }) => [{ type: 'Standings', id: contestId }],
    }),

    // ---- Problems and submissions ------------------------------------------
    problem: b.query<ProblemDetail, number>({
      query: (id) => `/problems/${id}`,
      providesTags: (_r, _e, id) => [{ type: 'Problem', id }],
    }),
    languages: b.query<LanguageInfo[], void>({
      query: () => '/languages',
      keepUnusedDataFor: 3600,
    }),
    runCode: b.mutation<
      RunResult,
      { problemId: number; language: Language; sourceCode: string; input: string }
    >({
      query: ({ problemId, ...body }) => ({
        url: `/problems/${problemId}/run`,
        method: 'POST',
        body,
      }),
    }),
    submit: b.mutation<
      Submission,
      { problemId: number; language: Language; sourceCode: string; clientRequestId: string }
    >({
      query: ({ problemId, ...body }) => ({
        url: `/problems/${problemId}/submissions`,
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Submissions'],
    }),
    submission: b.query<Submission, number>({
      query: (id) => `/submissions/${id}`,
      providesTags: (_r, _e, id) => [{ type: 'Submission', id }],
    }),
    submissions: b.query<Page<Submission>, PageArgs & { problemId?: number; contestId?: number }>({
      query: ({ problemId, contestId, page = 0, size = 20 }) => ({
        url: '/submissions',
        params: params({ problemId, contestId, page, size }),
      }),
      providesTags: ['Submissions'],
    }),

    // ---- Discussions -------------------------------------------------------
    comments: b.query<Page<Comment>, PageArgs & { problemId: number }>({
      query: ({ problemId, page = 0, size = 20 }) => ({
        url: `/problems/${problemId}/comments`,
        params: { page, size },
      }),
      providesTags: (_r, _e, { problemId }) => [{ type: 'Comments', id: problemId }],
    }),
    addComment: b.mutation<Comment, { problemId: number; body: string; parentId?: number }>({
      query: ({ problemId, ...body }) => ({
        url: `/problems/${problemId}/comments`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (_r, _e, { problemId }) => [{ type: 'Comments', id: problemId }],
    }),
    deleteComment: b.mutation<void, { id: number; problemId: number }>({
      query: ({ id }) => ({ url: `/comments/${id}`, method: 'DELETE' }),
      invalidatesTags: (_r, _e, { problemId }) => [{ type: 'Comments', id: problemId }],
    }),

    // ---- Administration ----------------------------------------------------
    adminContests: b.query<Page<AdminContest>, PageArgs>({
      query: ({ page = 0, size = 20 }) => ({ url: '/admin/contests', params: { page, size } }),
      providesTags: ['AdminContest'],
    }),
    adminContest: b.query<AdminContest, number>({
      query: (id) => `/admin/contests/${id}`,
      providesTags: (_r, _e, id) => [{ type: 'AdminContest', id }],
    }),
    createContest: b.mutation<AdminContest, ContestInput>({
      query: (body) => ({ url: '/admin/contests', method: 'POST', body }),
      invalidatesTags: ['AdminContest', 'Contests'],
    }),
    updateContest: b.mutation<AdminContest, { id: number; body: ContestInput }>({
      query: ({ id, body }) => ({ url: `/admin/contests/${id}`, method: 'PUT', body }),
      invalidatesTags: (_r, _e, { id }) => [
        'AdminContest',
        { type: 'AdminContest', id },
        'Contests',
        { type: 'Contest', id },
      ],
    }),
    deleteContest: b.mutation<void, number>({
      query: (id) => ({ url: `/admin/contests/${id}`, method: 'DELETE' }),
      invalidatesTags: ['AdminContest', 'Contests', 'Contest', 'Leaderboard', 'Profile'],
    }),
    adminProblems: b.query<AdminProblem[], number>({
      query: (contestId) => `/admin/contests/${contestId}/problems`,
      providesTags: (_r, _e, contestId) => [{ type: 'AdminProblem', id: `contest-${contestId}` }],
    }),
    adminProblem: b.query<AdminProblem, number>({
      query: (id) => `/admin/problems/${id}`,
      providesTags: (_r, _e, id) => [{ type: 'AdminProblem', id }],
    }),
    createProblem: b.mutation<AdminProblem, { contestId: number; body: ProblemInput }>({
      query: ({ contestId, body }) => ({
        url: `/admin/contests/${contestId}/problems`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (_r, _e, { contestId }) => [
        { type: 'AdminProblem', id: `contest-${contestId}` },
        { type: 'AdminContest', id: contestId },
        'AdminContest',
        { type: 'Contest', id: contestId },
      ],
    }),
    updateProblem: b.mutation<AdminProblem, { id: number; contestId: number; body: ProblemInput }>({
      query: ({ id, body }) => ({ url: `/admin/problems/${id}`, method: 'PUT', body }),
      invalidatesTags: (_r, _e, { id, contestId }) => [
        { type: 'AdminProblem', id },
        { type: 'AdminProblem', id: `contest-${contestId}` },
        { type: 'Problem', id },
        { type: 'Contest', id: contestId },
      ],
    }),
    deleteProblem: b.mutation<void, { id: number; contestId: number }>({
      query: ({ id }) => ({ url: `/admin/problems/${id}`, method: 'DELETE' }),
      invalidatesTags: (_r, _e, { contestId }) => [
        { type: 'AdminProblem', id: `contest-${contestId}` },
        { type: 'AdminContest', id: contestId },
        'AdminContest',
        { type: 'Contest', id: contestId },
      ],
    }),
    tests: b.query<TestCase[], number>({
      query: (problemId) => `/admin/problems/${problemId}/tests`,
      providesTags: (_r, _e, id) => [{ type: 'Tests', id }],
    }),
    saveTests: b.mutation<TestCase[], { problemId: number; tests: TestCaseInput[] }>({
      query: ({ problemId, tests }) => ({
        url: `/admin/problems/${problemId}/tests`,
        method: 'PUT',
        body: tests,
      }),
      invalidatesTags: (_r, _e, { problemId }) => [
        { type: 'Tests', id: problemId },
        { type: 'AdminProblem', id: problemId },
        { type: 'Problem', id: problemId },
        'AdminProblem',
      ],
    }),
    rejudge: b.mutation<{ queued: number }, number>({
      query: (problemId) => ({ url: `/admin/problems/${problemId}/rejudge`, method: 'POST' }),
      invalidatesTags: ['Submissions', 'Submission', 'Standings'],
    }),
  }),
})

export const {
  useMeQuery,
  useLoginMutation,
  useRegisterMutation,
  useLogoutMutation,
  useLogoutAllMutation,
  useVerifyEmailMutation,
  useResendVerificationMutation,
  useForgotPasswordMutation,
  useResetPasswordMutation,
  useUpdateProfileMutation,
  useChangePasswordMutation,
  useDeleteAccountMutation,
  useProfileQuery,
  useActivityQuery,
  useLeaderboardQuery,
  useContestsQuery,
  useContestQuery,
  useRegisterForContestMutation,
  useUnregisterFromContestMutation,
  useStandingsQuery,
  useProblemQuery,
  useLanguagesQuery,
  useRunCodeMutation,
  useSubmitMutation,
  useLazySubmissionQuery,
  useSubmissionQuery,
  useSubmissionsQuery,
  useCommentsQuery,
  useAddCommentMutation,
  useDeleteCommentMutation,
  useAdminContestsQuery,
  useAdminContestQuery,
  useCreateContestMutation,
  useUpdateContestMutation,
  useDeleteContestMutation,
  useAdminProblemsQuery,
  useAdminProblemQuery,
  useCreateProblemMutation,
  useUpdateProblemMutation,
  useDeleteProblemMutation,
  useTestsQuery,
  useSaveTestsMutation,
  useRejudgeMutation,
} = endpoints
