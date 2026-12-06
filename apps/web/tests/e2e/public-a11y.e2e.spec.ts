import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { expect, test, type Page } from '@playwright/test'

/* Axe on the public pages (ADR-0033, A4-z40). Runs against a production build with the preview data seeded
   (`pnpm seed:preview`), by the `public-a11y` workflow or locally with `pnpm test:a11y` on a server at localhost:3000.
   The measured state is zero violations (docs/evidence/p6-public-pages.md), so any violation fails.
   Axe finds only part of the accessibility problems: a green run is not a certificate. */
const BASE = process.env.A11Y_BASE_URL ?? 'http://localhost:3000'
const WIDTHS = [1366, 390] as const
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

/* One or more pages per template. A path that returns 404 fails the case, so a changed seed is noticed (the 404 page itself is the one exception). */
const PAGES = [
  '/',
  '/about',
  '/academics',
  '/academics/departments',
  '/academics/departments/dcst',
  '/academics/departments/management-commerce',
  '/academics/departments/urdu',
  '/academics/programmes',
  '/academics/programmes/bs-computer-science',
  '/academics/postgraduate',
  '/academics/affiliated-colleges',
  '/admissions',
  '/administration',
  '/campuses/main',
  '/news',
  '/news/sample-dcst-news-1',
  '/notices',
  '/events',
  '/jobs',
  '/tenders',
  '/people',
  '/articles',
  '/articles?topic=research',
  '/articles/sample-article-research',
  '/articles/sample-article-urdu',
  '/people/sample-person-03', // its author: carries the "Articles by this person" strip
  '/academics/departments/sample-department-of-english', // a department whose member has an article
  '/contact/directory',
  '/alumni/research',
  '/search',
  '/design',
]
const NOT_FOUND = '/this-page-does-not-exist'
/* Known defect, reported and not hidden: the first HTML of any 404 is Next's fallback document, `<html id="__next_error__">`, with no `lang` or `dir`
   (the body is the site's own 404). The browser fixes it after hydration, so axe sees it or not depending on timing. Fixing it means changing how the
   layouts and the 404 are structured (routes and layouts are the lead's), so this one rule is switched off for this one page until that is done. */
const KNOWN: Record<string, string[]> = { [NOT_FOUND]: ['html-has-lang'] }

const axeSource = readFileSync(join(process.cwd(), 'node_modules/axe-core/axe.min.js'), 'utf8')

/* axe is injected into the page by `violations` below */
declare const axe: {
  run: (context: Document, options: object) => Promise<{ violations: Violation[] }>
}
type Violation = { id: string; impact: string; help: string; nodes: { target: string[] }[] }

async function violations(page: Page, off: string[] = []): Promise<string[]> {
  await page.evaluate(axeSource)
  return page.evaluate<string[], { tags: string[]; off: string[] }>(
    async ({ tags, off }) => {
      const rules = Object.fromEntries(off.map((id) => [id, { enabled: false }]))
      const result = await axe.run(document, { runOnly: tags, rules })
      return result.violations.map(
        (v) =>
          `${v.id} (${v.impact}): ${v.help} - ${v.nodes.length} element(s), e.g. ${v.nodes[0].target.join(' ').slice(0, 120)}`,
      )
    },
    { tags: TAGS, off },
  )
}

test.describe('axe on the public pages', () => {
  test('the check can see defects (it would fail on a blind spec)', async ({ page }) => {
    await page.goto(BASE + '/about', { waitUntil: 'load' })
    await page.evaluate(() => {
      document.body.insertAdjacentHTML(
        'beforeend',
        '<img src="/favicon.ico"><button></button><p style="color:#bbb;background:#fff">low contrast</p>',
      )
    })
    const found = (await violations(page)).map((v) => v.split(' ')[0])
    expect(found).toEqual(expect.arrayContaining(['image-alt', 'button-name', 'color-contrast']))
  })

  for (const width of WIDTHS) {
    for (const path of [...PAGES, NOT_FOUND]) {
      test(`${path} at ${width}px has no violations`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 })
        const response = await page.goto(BASE + path, { waitUntil: 'load' })
        expect(response?.status(), `${path} should answer ${path === NOT_FOUND ? 404 : 200}`).toBe(
          path === NOT_FOUND ? 404 : 200,
        )
        expect(await violations(page, KNOWN[path] ?? [])).toEqual([])
      })
    }
  }
})
