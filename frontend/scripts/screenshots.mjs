// Captures the README screenshots from a running, seeded stack:
//   BASE_URL=http://localhost:3200 node scripts/screenshots.mjs
// Uses the installed Google Chrome (CHANNEL=chromium for Playwright's build).
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const base = process.env.BASE_URL ?? 'http://localhost:3200'
const out = new URL('../../docs/images/', import.meta.url)
const password = process.env.SEED_PASSWORD ?? 'Demo-password-1'

const browser = await chromium.launch({ channel: process.env.CHANNEL ?? 'chrome' })
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  colorScheme: 'light',
  deviceScaleFactor: 1,
})
const page = await context.newPage()
const shot = (name) => page.screenshot({ path: fileURLToPath(new URL(`${name}.png`, out)) })

await page.goto(`${base}/`)
await page.getByRole('heading', { level: 1 }).waitFor()
await shot('home')

await page.goto(`${base}/login`)
await page.getByLabel('E-mail').fill('alice@contester.dev')
await page.getByLabel('Password', { exact: true }).fill(password)
await page.getByRole('button', { name: 'Log in' }).click()
await page.getByRole('heading', { name: 'Contests' }).waitFor()
await page.getByRole('link', { name: 'Weekly Challenge #7' }).waitFor()
await shot('contests')

await page.getByRole('link', { name: 'Weekly Challenge #7' }).click()
await page.getByRole('link', { name: 'Balanced Brackets' }).click()
await page.locator('.monaco-editor').first().waitFor()
await page.getByRole('tab', { name: 'My submissions' }).click()
await page.waitForTimeout(800)
await shot('problem')

await page.goto(`${base}/contests/2/standings`)
await page.getByRole('heading', { name: 'Standings' }).waitFor()
await page.waitForTimeout(500)
await shot('standings')

await page.goto(`${base}/leaderboard`)
await page.getByRole('heading', { name: 'Leaderboard' }).waitFor()
await page.waitForTimeout(500)
await shot('leaderboard')

await browser.close()
console.log('Screenshots written to docs/images/')
