import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

// Runs against a real stack with demo data (E2E_BASE_URL, see playwright.config.ts):
// real API, database and Piston. The submission is judged for real.
test.skip(!process.env.E2E_BASE_URL, 'needs E2E_BASE_URL and a seeded stack')

const password = process.env.SEED_PASSWORD ?? 'Demo-password-1'

// No indented blocks: the editor auto-indents after a line ending in ':', even
// for inserted text.
const SIEVE = [
  'n = int(input())',
  's = bytearray([1]) * (n + 1)',
  's[0:2] = bytearray(2)',
  'for i in range(2, int(n ** 0.5) + 1): s[i * i :: i] = bytearray(len(range(i * i, n + 1, i))) if s[i] else s[i * i :: i]',
  'print(sum(s))',
  '',
].join('\n')

async function expectNoA11yViolations(page: Page) {
  // Monaco renders its own widgets; they are excluded like any third-party embed.
  const results = await new AxeBuilder({ page }).exclude('.monaco-editor').analyze()
  expect(results.violations).toEqual([])
}

test('a participant solves a problem and appears in the standings', async ({ page }) => {
  test.setTimeout(150_000)
  await page.goto('/login')
  await page.getByLabel('E-mail').fill('dana@contester.dev')
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Log in' }).click()
  await expect(page.getByRole('heading', { name: 'Contests' })).toBeVisible()

  await page.getByRole('link', { name: 'Weekly Challenge #7' }).click()
  await expect(page.getByRole('heading', { name: 'Weekly Challenge #7' })).toBeVisible()
  await expectNoA11yViolations(page)

  await page.getByRole('link', { name: 'Count Primes' }).click()
  await expect(page.getByRole('heading', { name: /Count Primes/ })).toBeVisible()
  await page.getByLabel('Language').selectOption('python')

  // Replace the template; insertText avoids the editor's bracket closing.
  const editor = page.locator('.monaco-editor').first()
  await editor.click()
  await page.keyboard.press('ControlOrMeta+A')
  await page.keyboard.press('Delete')
  await page.keyboard.insertText(SIEVE)

  await page.getByRole('button', { name: 'Submit' }).click()
  await expect(page.getByText('Accepted', { exact: true }).first()).toBeVisible({ timeout: 90_000 })
  await expect(page.getByText(/10\/10 tests passed/)).toBeVisible()
  await expectNoA11yViolations(page)

  await page.goto('/contests')
  await page.getByRole('link', { name: 'Weekly Challenge #7' }).click()
  await page.getByRole('link', { name: 'Standings' }).click()
  const row = page.getByRole('row', { name: /dana/ })
  await expect(row).toBeVisible()
  await expectNoA11yViolations(page)
})

test('anonymous visitors can read the leaderboard but not submit', async ({ page }) => {
  await page.goto('/leaderboard')
  await expect(page.getByRole('heading', { name: 'Leaderboard' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'alice' })).toBeVisible()
  await expectNoA11yViolations(page)

  const status = await page.evaluate(async () => {
    const res = await fetch('/api/v1/problems/1/submissions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        language: 'python',
        sourceCode: 'print(1)',
        clientRequestId: crypto.randomUUID(),
      }),
    })
    return res.status
  })
  // No session and no CSRF token: rejected before reaching the judge.
  expect([401, 403]).toContain(status)
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('public pages do not scroll sideways', async ({ page, request }) => {
    const ongoing = await (await request.get('/api/v1/contests?status=ONGOING&size=1')).json()
    const id = ongoing.items[0].id
    for (const path of [
      '/',
      '/contests',
      `/contests/${id}`,
      `/contests/${id}/standings`,
      '/leaderboard',
    ]) {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      // A string expression: the e2e tsconfig has no DOM types.
      const [scroll, client] = await page.evaluate<[number, number]>(
        '[document.documentElement.scrollWidth, document.documentElement.clientWidth]',
      )
      expect(scroll, path).toBeLessThanOrEqual(client)
    }
  })
})
