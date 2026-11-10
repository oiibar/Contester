import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

const json = (body: unknown, status = 200) => ({
  status,
  contentType: 'application/json',
  body: JSON.stringify(body),
})

async function mockApi(page: Page) {
  await page.route('**/api/v1/**', async (route) => {
    const url = new URL(route.request().url())
    const path = url.pathname.replace('/api/v1', '')
    if (path === '/auth/csrf') return route.fulfill({ status: 204 })
    if (path === '/auth/me') return route.fulfill(json({ status: 401 }, 401))
    if (path === '/contests') {
      const now = Date.now()
      return route.fulfill(
        json({
          items: [
            {
              id: 1,
              title: 'Autumn Cup',
              startsAt: new Date(now - 3_600_000).toISOString(),
              endsAt: new Date(now + 3_600_000).toISOString(),
              status: 'ONGOING',
              problemCount: 4,
              participantCount: 20,
              registered: false,
            },
          ],
          page: 0,
          size: 12,
          totalItems: 1,
          totalPages: 1,
        }),
      )
    }
    return route.fulfill(json({ status: 404, title: 'Not Found' }, 404))
  })
}

test('landing page links to contests and has no a11y violations', async ({ page }) => {
  await mockApi(page)
  await page.goto('/')
  await expect(page).toHaveTitle(/Contester/)
  await page.getByRole('link', { name: 'Browse contests' }).first().click()
  await expect(page.getByRole('heading', { name: 'Contests' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Autumn Cup' })).toBeVisible()
  const results = await new AxeBuilder({ page }).analyze()
  expect(results.violations).toEqual([])
})

test('unknown routes show the 404 page', async ({ page }) => {
  await mockApi(page)
  await page.goto('/definitely/not/here')
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible()
})
