import type { TestCaseInput } from '@/api/types'

export const MAX_TESTS = 100
const MAX_BYTES = 1024 * 1024

const byteLength = (s: string) => new Blob([s]).size

/** Readable problems with a test set; empty when it can be saved. */
export function validateTests(rows: TestCaseInput[]): string[] {
  const problems: string[] = []
  if (rows.length === 0) problems.push('Add at least one test.')
  if (rows.length > MAX_TESTS) problems.push(`At most ${MAX_TESTS} tests are allowed.`)
  rows.forEach((r, i) => {
    if (byteLength(r.input) > MAX_BYTES) problems.push(`Test ${i + 1}: input is larger than 1 MB.`)
    if (byteLength(r.expectedOutput) > MAX_BYTES)
      problems.push(`Test ${i + 1}: expected output is larger than 1 MB.`)
  })
  return problems
}
