import { useSyncExternalStore } from 'react'

export type ToastTone = 'success' | 'error' | 'info'

export interface Toast {
  id: number
  tone: ToastTone
  message: string
}

let toasts: Toast[] = []
let nextId = 1
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export function dismissToast(id: number) {
  toasts = toasts.filter((t) => t.id !== id)
  emit()
}

function push(tone: ToastTone, message: string, ttl = tone === 'error' ? 7000 : 4000) {
  const id = nextId++
  toasts = [...toasts.slice(-3), { id, tone, message }]
  emit()
  setTimeout(() => dismissToast(id), ttl)
  return id
}

export const toast = {
  success: (m: string) => push('success', m),
  error: (m: string) => push('error', m),
  info: (m: string) => push('info', m),
}

export function useToasts(): Toast[] {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => toasts,
    () => toasts,
  )
}

/** Test helper. */
export function resetToasts() {
  toasts = []
  emit()
}
