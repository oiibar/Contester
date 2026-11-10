import type { Language } from '@/api/types'

const PREFIX = 'contester:draft'
const LANGUAGE_KEY = 'contester:language'
const MAX_DRAFT = 64 * 1024

export const draftKey = (problemId: number, language: Language) =>
  `${PREFIX}:${problemId}:${language}`

// localStorage can throw (private mode, quota), so every access is guarded.
export function loadDraft(problemId: number, language: Language): string | null {
  try {
    return localStorage.getItem(draftKey(problemId, language))
  } catch {
    return null
  }
}

export function saveDraft(problemId: number, language: Language, code: string): void {
  try {
    if (code.length > MAX_DRAFT) return
    localStorage.setItem(draftKey(problemId, language), code)
  } catch {
    /* ignore */
  }
}

export function clearDraft(problemId: number, language: Language): void {
  try {
    localStorage.removeItem(draftKey(problemId, language))
  } catch {
    /* ignore */
  }
}

export function loadLanguage(): Language | null {
  try {
    const v = localStorage.getItem(LANGUAGE_KEY)
    return v === 'python' || v === 'javascript' || v === 'java' || v === 'cpp' ? v : null
  } catch {
    return null
  }
}

export function saveLanguage(language: Language): void {
  try {
    localStorage.setItem(LANGUAGE_KEY, language)
  } catch {
    /* ignore */
  }
}
