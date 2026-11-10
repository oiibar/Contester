// Mirrors the API rules in docs/api.md so users get instant feedback.
// The server validates again and remains the authority.

export function validateEmail(v: string): string | undefined {
  const value = v.trim()
  if (!value) return 'E-mail is required'
  if (value.length > 254) return 'E-mail is too long'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return 'Enter a valid e-mail address'
}

export function validateUsername(v: string): string | undefined {
  if (!v) return 'Username is required'
  if (!/^[A-Za-z0-9_]{3,20}$/.test(v)) {
    return '3–20 characters: letters, digits and underscores'
  }
}

export function validatePassword(v: string): string | undefined {
  if (!v) return 'Password is required'
  if (v.length < 8) return 'At least 8 characters'
  if (v.length > 128) return 'At most 128 characters'
  if (!/[A-Za-z]/.test(v)) return 'Include at least one letter'
  if (!/\d/.test(v)) return 'Include at least one number'
}

export function validateLength(
  v: string,
  { label, min = 0, max }: { label: string; min?: number; max: number },
): string | undefined {
  const len = v.trim().length
  if (min > 0 && len === 0) return `${label} is required`
  if (len < min) return `${label} must be at least ${min} characters`
  if (v.length > max) return `${label} must be at most ${max.toLocaleString()} characters`
}

export function validateIntRange(
  v: string,
  { label, min, max }: { label: string; min: number; max: number },
): string | undefined {
  if (v.trim() === '') return `${label} is required`
  const n = Number(v)
  if (!Number.isInteger(n)) return `${label} must be a whole number`
  if (n < min || n > max) return `${label} must be between ${min} and ${max}`
}

/** Removes undefined entries; an empty object means the form is valid. */
export function compact(errors: Record<string, string | undefined>): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(errors)) if (v) out[k] = v
  return out
}
