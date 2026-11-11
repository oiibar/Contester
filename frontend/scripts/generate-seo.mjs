// Writes dist/robots.txt and dist/sitemap.xml after the Vite build, and makes the
// Open Graph image URL in dist/index.html absolute (link previews need that).
// SITE_URL is the public origin, e.g. https://contester.example.com.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = resolve(root, 'dist')
const site = (process.env.SITE_URL || 'http://localhost:3200').replace(/\/+$/, '')

const PUBLIC_PATHS = ['/', '/contests', '/leaderboard', '/login', '/signup']
const PRIVATE_PATHS = ['/admin', '/settings', '/submissions', '/reset-password', '/verify-email']

const robots = [
  'User-agent: *',
  ...PRIVATE_PATHS.map((p) => `Disallow: ${p}`),
  'Disallow: /api/',
  '',
  `Sitemap: ${site}/sitemap.xml`,
  '',
].join('\n')

const escapeXml = (s) =>
  s.replace(
    /[<>&'"]/g,
    (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c],
  )

const today = new Date().toISOString().slice(0, 10)
const sitemap = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...PUBLIC_PATHS.map(
    (p) =>
      `  <url><loc>${escapeXml(site + p)}</loc><lastmod>${today}</lastmod><changefreq>${
        p === '/contests' || p === '/leaderboard' ? 'hourly' : 'weekly'
      }</changefreq></url>`,
  ),
  '</urlset>',
  '',
].join('\n')

mkdirSync(outDir, { recursive: true })
writeFileSync(resolve(outDir, 'robots.txt'), robots)
writeFileSync(resolve(outDir, 'sitemap.xml'), sitemap)
const indexPath = resolve(outDir, 'index.html')
const index = readFileSync(indexPath, 'utf8').replace(
  '<meta property="og:image" content="/og-image.png" />',
  `<meta property="og:image" content="${site}/og-image.png" />
    <meta property="og:url" content="${site}/" />`,
)
writeFileSync(indexPath, index)
console.log(`SEO files written for ${site}`)
