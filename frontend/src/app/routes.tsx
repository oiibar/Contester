import type { ComponentType } from 'react'
import type { RouteObject } from 'react-router'
import { AppLayout } from '@/components/layout/AppLayout'
import { GuestOnly, RequireAdmin, RequireAuth } from '@/components/layout/guards'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { RouteError } from '@/pages/RouteError'

type PageModule = { default: ComponentType }

/** Code-split page: each route loads its own chunk on first visit. */
const page = (load: () => Promise<PageModule>) => async () => ({
  Component: (await load()).default,
})

export const routes: RouteObject[] = [
  {
    element: <AppLayout />,
    errorElement: <RouteError />,
    children: [
      {
        errorElement: <RouteError />,
        children: [
          { index: true, lazy: page(() => import('@/pages/HomePage')) },
          { path: 'contests', lazy: page(() => import('@/pages/contests/ContestsPage')) },
          { path: 'contests/:id', lazy: page(() => import('@/pages/contests/ContestPage')) },
          {
            path: 'contests/:id/standings',
            lazy: page(() => import('@/pages/contests/StandingsPage')),
          },
          { path: 'problems/:id', lazy: page(() => import('@/pages/ProblemPage')) },
          { path: 'leaderboard', lazy: page(() => import('@/pages/LeaderboardPage')) },
          { path: 'users/:username', lazy: page(() => import('@/pages/ProfilePage')) },
          { path: 'forgot-password', lazy: page(() => import('@/pages/auth/ForgotPasswordPage')) },
          { path: 'reset-password', lazy: page(() => import('@/pages/auth/ResetPasswordPage')) },
          { path: 'verify-email', lazy: page(() => import('@/pages/auth/VerifyEmailPage')) },
          {
            element: <GuestOnly />,
            children: [
              { path: 'login', lazy: page(() => import('@/pages/auth/LoginPage')) },
              { path: 'signup', lazy: page(() => import('@/pages/auth/SignupPage')) },
            ],
          },
          {
            element: <RequireAuth />,
            children: [
              { path: 'submissions', lazy: page(() => import('@/pages/SubmissionsPage')) },
              { path: 'settings', lazy: page(() => import('@/pages/SettingsPage')) },
            ],
          },
          {
            path: 'admin',
            element: <RequireAdmin />,
            children: [
              { index: true, lazy: page(() => import('@/pages/admin/AdminContestsPage')) },
              {
                path: 'contests/new',
                lazy: page(() => import('@/pages/admin/AdminContestEditPage')),
              },
              {
                path: 'contests/:id',
                lazy: page(() => import('@/pages/admin/AdminContestEditPage')),
              },
              {
                path: 'contests/:contestId/problems/new',
                lazy: page(() => import('@/pages/admin/AdminProblemEditPage')),
              },
              {
                path: 'problems/:problemId',
                lazy: page(() => import('@/pages/admin/AdminProblemEditPage')),
              },
            ],
          },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
]
