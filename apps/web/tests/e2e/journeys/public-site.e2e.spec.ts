/**
 * Journey 2 (slice 3az): the public site as a visitor meets it. Every public address from the three sitemaps
 * plus a fixed list of the main sections is opened in a real browser, in English on a desktop and in Urdu on a
 * phone. A page passes when it answers 200, has a title and a main heading, throws no script error, makes no
 * failed request to this site, and does not scroll sideways.
 *
 * The fresh test database holds only the setup fixtures, so list pages show their empty state. A crawl of a
 * populated site is the same spec run against the demo database (not run in CI).
 */
import { expect, test, type Page } from '@playwright/test'

import { BASE, pub } from './support'

const MAIN = [
  '/',
  '/about',
  '/about/vice-chancellors-message',
  '/academics',
  '/academics/departments',
  '/academics/programmes',
  '/academics/postgraduate',
  '/academics/affiliated-colleges',
  '/administration',
  '/admissions',
  '/admissions/merit-lists',
  '/campuses/main',
  '/campuses/sangota',
  '/campuses/women',
  '/contact/directory',
  '/downloads',
  '/events',
  '/jobs',
  '/news',
  '/notices',
  '/tenders',
  '/people',
  '/research',
  '/search',
  '/academic-calendar',
]

/** Addresses listed in the sitemaps (page and content sitemaps), as paths, capped so the run stays short. */
async function fromSitemaps(): Promise<string[]> {
  const out = new Set<string>()
  for (const s of ['/pages-sitemap.xml', '/posts-sitemap.xml', '/content-sitemap.xml']) {
    const r = await pub(s)
    if (r.status !== 200) continue
    for (const m of r.text.matchAll(/<loc>([^<]+)<\/loc>/g)) {
      try {
        const u = new URL(m[1]!)
        out.add(u.pathname)
      } catch {
        /* not an address */
      }
    }
  }
  return [...out]
}

/** Things that are not this site's fault and not worth failing for. */
const IGNORED = [/favicon/, /fonts\.(googleapis|gstatic)/, /_vercel/]

function watch(page: Page) {
  const problems: string[] = []
  page.on('pageerror', (e) => problems.push(`script error: ${e.message}`))
  page.on('console', (m) => {
    if (m.type() === 'error' && !IGNORED.some((r) => r.test(m.text()))) problems.push(`console: ${m.text().slice(0, 200)}`)
  })
  page.on('response', (r) => {
    const u = r.url()
    if (u.startsWith(BASE) && r.status() >= 400 && !IGNORED.some((x) => x.test(u))) problems.push(`${r.status()} ${u.replace(BASE, '')}`)
  })
  return problems
}

const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

test.describe('every public page', () => {
  test.setTimeout(600_000)

  test('English on a desktop: answers, has a title and one main heading, no errors, no sideways scroll', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    const paths = [...new Set([...MAIN, ...(await fromSitemaps())])].filter((p) => !p.endsWith('.xml')).slice(0, 80)
    expect(paths.length).toBeGreaterThanOrEqual(MAIN.length)
    const failures: string[] = []
    for (const path of paths) {
      const problems = watch(page)
      const res = await page.goto(BASE + path, { waitUntil: 'load' })
      const bad: string[] = []
      if (!res || res.status() !== 200) bad.push(`status ${res?.status()}`)
      if (!(await page.title()).trim()) bad.push('no title')
      const h1 = await page.locator('h1').count()
      if (h1 !== 1) bad.push(`${h1} h1`)
      if ((await page.locator('html').getAttribute('lang')) !== 'en') bad.push('html lang is not en')
      if ((await sideways(page)) > 0) bad.push('sideways scroll')
      const noAlt = await page.locator('img:not([alt])').count()
      if (noAlt) bad.push(`${noAlt} image(s) with no alt attribute`)
      bad.push(...problems)
      page.removeAllListeners('pageerror')
      page.removeAllListeners('console')
      page.removeAllListeners('response')
      if (bad.length) failures.push(`${path}: ${bad.join('; ')}`)
    }
    expect(failures, failures.join('\n')).toEqual([])
  })

  test('Urdu on a phone: right to left, no sideways scroll', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
    const page = await ctx.newPage()
    const failures: string[] = []
    for (const path of MAIN.slice(0, 16)) {
      await page.goto(BASE + path, { waitUntil: 'load' })
      await page.getByRole('button', { name: 'اردو' }).first().click()
      const dir = await page.locator('html').getAttribute('dir')
      const over = await sideways(page)
      if (dir !== 'rtl') failures.push(`${path}: dir is ${dir}`)
      if (over > 0) failures.push(`${path}: sideways scroll ${over}px`)
    }
    expect(failures, failures.join('\n')).toEqual([])
    await ctx.close()
  })

  test('the links on the home page lead somewhere', async ({ page, request }) => {
    await page.goto(BASE + '/')
    const hrefs = await page.$$eval('a[href]', (as) => as.map((a) => (a as HTMLAnchorElement).getAttribute('href') ?? ''))
    const internal = [...new Set(hrefs.filter((h) => h.startsWith('/') && !h.startsWith('//')).map((h) => h.split('#')[0]!))]
      .filter((h) => h !== '')
      .slice(0, 120)
    expect(internal.length).toBeGreaterThan(5)
    const broken: string[] = []
    for (const h of internal) {
      const r = await request.get(BASE + h, { maxRedirects: 5 })
      if (r.status() >= 400) broken.push(`${h} -> ${r.status()}`)
    }
    expect(broken, broken.join('\n')).toEqual([])
  })

  test('an unknown address is a real 404 with a way back, and is not indexed', async ({ page }) => {
    const res = await page.goto(BASE + '/this-page-does-not-exist-' + Date.now())
    expect(res?.status()).toBe(404)
    await expect(page.locator('h1')).toHaveCount(1)
    await expect(page.getByRole('link', { name: /home/i }).first()).toBeVisible()
    const robots = await page.locator('meta[name="robots"]').evaluateAll((els) => els.map((e) => e.getAttribute('content') ?? ''))
    expect(robots.join(' ')).toMatch(/noindex/)
    expect(robots.join(' ')).not.toMatch(/(^|[\s,])index(?![a-z])/)
  })

  test('robots.txt and the sitemaps are served and well formed', async () => {
    const robots = await pub('/robots.txt')
    expect(robots.status).toBe(200)
    expect(robots.text).toMatch(/sitemap/i)
    expect(robots.text).not.toMatch(/Disallow:\s*\/\s*$/m) // the whole site must not be blocked
    for (const s of ['/pages-sitemap.xml', '/posts-sitemap.xml', '/content-sitemap.xml']) {
      const r = await pub(s)
      expect(r.status, s).toBe(200)
      expect(r.text, s).toContain('<urlset')
    }
  })
})
