import { useEffect, useState, useSyncExternalStore } from 'react'

const APP = 'Contester'

export function usePageTitle(title: string | undefined) {
  useEffect(() => {
    document.title = title ? `${title} · ${APP}` : `${APP}: programming contests`
  }, [title])
}

/** Current time, re-rendering every `intervalMs` (for countdowns). */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs)
    return () => window.clearInterval(id)
  }, [intervalMs])
  return now
}

const darkQuery = '(prefers-color-scheme: dark)'

function subscribeDark(onChange: () => void) {
  if (typeof window.matchMedia !== 'function') return () => {}
  const mq = window.matchMedia(darkQuery)
  mq.addEventListener('change', onChange)
  return () => mq.removeEventListener('change', onChange)
}

export function usePrefersDark(): boolean {
  return useSyncExternalStore(
    subscribeDark,
    () => (typeof window.matchMedia === 'function' ? window.matchMedia(darkQuery).matches : false),
    () => false,
  )
}
