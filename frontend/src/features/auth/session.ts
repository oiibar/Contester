import { useDispatch } from 'react-redux'
import { useCallback } from 'react'
import { api } from '@/api/baseApi'
import { SESSION_TAGS, endpoints, useMeQuery } from '@/api/endpoints'
import type { CurrentUser } from '@/api/types'
import type { AppDispatch } from '@/app/store'

/** The logged-in user (null when logged out, undefined while loading). */
export function useSession() {
  const { data, isLoading, isError, refetch } = useMeQuery()
  return {
    user: data ?? null,
    loading: isLoading,
    error: isError,
    refetch,
    isAdmin: data?.role === 'ADMIN',
  }
}

/** Updates the cached user and refreshes data that depends on the session. */
export function useSetSession() {
  const dispatch = useDispatch<AppDispatch>()
  return useCallback(
    (user: CurrentUser | null) => {
      dispatch(endpoints.util.upsertQueryData('me', undefined, user))
      dispatch(api.util.invalidateTags([...SESSION_TAGS]))
    },
    [dispatch],
  )
}
