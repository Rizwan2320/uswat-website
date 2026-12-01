/**
 * Journey 1 (slice 3az): one notice, from a draft in the admin to the public site and back out again.
 * Browser: the editor and the head (approver) in the real admin. HTTP: what any visitor sees on the public
 * page, the list, the RSS feed, the content sitemap and the search at each step, and how long the public site
 * takes to notice a change (the cache refresh after a save; the page cache alone would take 5 minutes).
 */
import { expect, test } from '@playwright/test'

import { BASE, fx, pub, rest, signIn, tokenFor, uniq, within } from './support'

type Seen = { page: number; list: boolean; feed: boolean; sitemap: boolean; search: boolean; home: boolean }

test.describe.configure({ mode: 'serial' })

test.describe('a notice from draft to public to gone', () => {
  const title = uniq('journey-notice')
  const word = title.toLowerCase() // one unique word to search for
  let id = 0
  let slug = ''
  let adminToken = ''

  /** What a visitor with no login can see right now. */
  async function seen(): Promise<Seen> {
    const path = slug ? `/notices/${encodeURIComponent(slug)}` : '/notices/not-yet-a-slug'
    const [one, list, feed, map, search, home] = await Promise.all([
      pub(path),
      pub('/notices'),
      pub('/notices/feed.xml'),
      pub('/content-sitemap.xml'),
      pub(`/search?q=${encodeURIComponent(word)}`),
      pub('/'),
    ])
    return {
      page: one.status,
      list: list.text.includes(title),
      feed: feed.text.includes(title),
      sitemap: !!slug && map.text.includes(encodeURIComponent(slug)),
      // The search page echoes the query, so look for a result link, not the words.
      search: !!slug && search.text.includes(`/notices/${encodeURIComponent(slug)}`),
      // The home page is cached as a whole page; it must not keep linking to a notice that has gone.
      home: !!slug && home.text.includes(`/notices/${encodeURIComponent(slug)}`),
    }
  }
  const nowhere: Seen = { page: 404, list: false, feed: false, sitemap: false, search: false, home: false }

  // Opening the address while it is still a draft puts a 404 in the page cache. Publishing must replace it
  // (journey finding F-3): the page, not only the lists, has to be refreshed.
  test('the editor writes a notice; nobody else can see it yet', async ({ page }) => {
    adminToken = await tokenFor(fx.admin)
    await signIn(page, fx.editor)
    await page.goto(`${BASE}/admin/collections/notices/create`)
    await page.fill('input[name="title"]', title)
    await page.fill('input[name="governance.source"]', 'https://example.test/source')
    await within(async () => {
      const r = await rest('GET', `notices?where[title][equals]=${encodeURIComponent(title)}&draft=true&depth=0`, {
        token: adminToken,
      })
      const d = r.json.docs?.[0]
      if (d) {
        id = d.id
        slug = d.slug ?? ''
      }
      return d?.governance?.status
    }).toBe('draft')
    expect(id).toBeGreaterThan(0)
    // An anonymous visitor gets nothing: not the API record, not the page, not the list.
    expect((await rest('GET', `notices/${id}`)).status).toBeGreaterThanOrEqual(400)
    expect(await seen()).toEqual(nowhere)
  })

  test('sent for review it is still not public', async ({ page }) => {
    await signIn(page, fx.editor)
    await page.goto(`${BASE}/admin/collections/notices/${id}`)
    await page.getByRole('button', { name: 'Send for review', exact: true }).click()
    await within(async () => (await rest('GET', `notices/${id}?draft=true&depth=0`, { token: adminToken })).json.governance.status).toBe(
      'in_review',
    )
    expect(await seen()).toEqual(nowhere)
  })

  test('the head approves, verifies and publishes; the public site shows it within 30 seconds', async ({ page }) => {
    await signIn(page, fx.approver)
    await expect(page.locator('.editor-dashboard')).toContainText(title)
    await page.goto(`${BASE}/admin/collections/notices/${id}`)
    const status = async () =>
      (await rest('GET', `notices/${id}?draft=true&depth=0`, { token: adminToken })).json.governance
    await page.getByRole('button', { name: 'Approve', exact: true }).click()
    await within(async () => (await status()).status).toBe('approved')
    await page.getByRole('button', { name: 'Mark verified', exact: true }).click()
    await within(async () => (await status()).verificationStatus).toBe('verified')
    await page.getByRole('button', { name: 'Publish', exact: true }).click()
    await within(async () => (await rest('GET', `notices/${id}?depth=0`, { token: adminToken })).json._status).toBe('published')

    const t0 = Date.now()
    await within(async () => {
      if (!slug) {
        slug = (await rest('GET', `notices/${id}?depth=0`, { token: adminToken })).json.slug ?? ''
      }
      return seen()
    }).toMatchObject({ page: 200, list: true, feed: true, sitemap: true, search: true })
    test.info().annotations.push({ type: 'public-refresh-ms', description: String(Date.now() - t0) })
  })

  test('the public page is a proper page: title, one main heading, canonical address, no console errors', async ({
    page,
  }) => {
    const errors: string[] = []
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
    page.on('pageerror', (e) => errors.push(String(e)))
    await page.goto(`${BASE}/notices/${encodeURIComponent(slug)}`)
    await expect(page).toHaveTitle(new RegExp(title))
    await expect(page.locator('h1')).toHaveCount(1)
    await expect(page.locator('h1')).toContainText(title)
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', new RegExp(encodeURIComponent(slug)))
    expect(errors).toEqual([])
  })

  test('in Urdu on a phone the page turns right to left and does not scroll sideways', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } })
    const page = await ctx.newPage()
    await page.goto(`${BASE}/notices/${encodeURIComponent(slug)}`)
    await page.getByRole('button', { name: 'اردو' }).first().click()
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
    await expect(page.locator('html')).toHaveAttribute('lang', 'ur')
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(overflow).toBeLessThanOrEqual(0)
    await ctx.close()
  })

  test('unpublished, it leaves the page, the list, the feed, the sitemap and the search', async () => {
    const r = await rest('PATCH', `notices/${id}`, { token: adminToken, body: { _status: 'draft' } })
    expect(r.status, JSON.stringify(r.json).slice(0, 300)).toBeLessThan(300)
    await within(seen).toEqual(nowhere)
  })

  test('deleted, it stays gone and the address is a real 404', async () => {
    const r = await rest('DELETE', `notices/${id}`, { token: adminToken })
    expect(r.status).toBeLessThan(300)
    await within(seen).toEqual(nowhere)
    const gone = await pub(`/notices/${encodeURIComponent(slug)}`)
    expect(gone.status).toBe(404)
  })
})
