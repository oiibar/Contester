// Renders public/og-image.png (1200x630 link preview) from inline HTML:
//   node scripts/og-image.mjs
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const logo = readFileSync(new URL('../public/favicon.svg', import.meta.url), 'utf8')
const html = `<!doctype html><html><head><style>
  body { margin: 0; width: 1200px; height: 630px; display: flex; font-family: 'Segoe UI', system-ui, sans-serif;
         background: #f8f9fb; color: #1b1f29; }
  .left { flex: 1; padding: 80px 48px 80px 80px; display: flex; flex-direction: column; justify-content: center; }
  .brand { display: flex; align-items: center; gap: 18px; font-size: 40px; font-weight: 700; }
  .brand svg { width: 64px; height: 64px; }
  h1 { font-size: 56px; line-height: 1.08; margin: 40px 0 24px; letter-spacing: -1px; }
  h1 span { color: #4f46e5; }
  p { font-size: 28px; color: #5b6474; margin: 0; }
  .code { align-self: center; margin-right: 80px; width: 400px; padding: 30px; flex-shrink: 0; border-radius: 20px;
          background: #1e1b4b; color: #e0e7ff; font: 20px/1.6 Consolas, monospace;
          box-shadow: 0 30px 60px rgba(30, 27, 75, .25); }
  .ok { color: #86efac; margin-top: 18px; }
</style></head><body>
  <div class="left">
    <div class="brand">${logo}Contester</div>
    <h1>Programming contests<br><span>with an online judge.</span></h1>
    <p>Python · JavaScript · Java · C++</p>
  </div>
  <div class="code"># A. Sum of two numbers<br>a, b = map(int, input().split())<br>print(a + b)<div class="ok">✓ Accepted</div></div>
</body></html>`

const browser = await chromium.launch({ channel: process.env.CHANNEL ?? 'chrome' })
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
await page.setContent(html)
await page.screenshot({ path: fileURLToPath(new URL('../public/og-image.png', import.meta.url)) })
await browser.close()
console.log('public/og-image.png written')
