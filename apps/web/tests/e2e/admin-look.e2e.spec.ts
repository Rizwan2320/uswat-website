import { expect, test } from '@playwright/test'

/** Slice 3u: the admin carries the university's identity and the site's type and colours. */
test('sign-in page: crest, name, site fonts, gold button, tab title', async ({ page }) => {
  await page.goto('http://localhost:3000/admin/login')
  await expect(page).toHaveTitle(/University of Swat CMS/)
  const logo = page.getByRole('img', { name: /University of Swat, website content management/ })
  await expect(logo).toBeVisible()
  await expect(logo.locator('img')).toBeVisible()

  const name = page.getByText('University of Swat', { exact: true }).first()
  expect(await name.evaluate((el) => getComputedStyle(el).fontFamily)).toContain('Playfair Display')

  // The sign-in button is the owner's gold (#F2B705) with navy text (slice 3aw), not Payload's grey.
  const button = page.getByRole('button', { name: 'Login' })
  // Computed colours come back as rgb(242 183 5) or, for a mixed colour, color(srgb 0.95 0.72 0.02).
  const channels = (css: string) => {
    const scale = css.startsWith('color(') ? 255 : 1
    return css
      .replace(/^color\(srgb/, '')
      .match(/\d+(\.\d+)?/g)!
      .slice(0, 3)
      .map((n) => Number(n) * scale)
  }
  const [r, g, b] = channels(await button.evaluate((el) => getComputedStyle(el).backgroundColor))
  expect(r).toBeGreaterThan(220)
  expect(g).toBeGreaterThan(150)
  expect(g).toBeLessThan(210)
  expect(b).toBeLessThan(60)
  const [tr, tg, tb] = channels(await button.evaluate((el) => getComputedStyle(el).color))
  expect(tr + tg + tb).toBeLessThan(250) // dark navy text

  // Body text uses the site's sans face.
  const body = await page.evaluate(() => getComputedStyle(document.body).fontFamily)
  expect(body).toContain('Lato')
})

test('sign-in page in dark mode keeps readable text on a dark page', async ({ page, context }) => {
  await context.addCookies([{ name: 'payload-theme', value: 'dark', url: 'http://localhost:3000' }])
  await page.goto('http://localhost:3000/admin/login')
  const [bg, fg] = await page.evaluate(() => {
    const lum = (c: string) => {
      const scale = c.startsWith('color(') ? 255 : 1
      const [r, g, b] = (c.replace(/^color\(srgb/, '').match(/\d+(\.\d+)?/g) ?? ['0', '0', '0'])
        .slice(0, 3)
        .map((n) => Number(n) * scale)
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const s = getComputedStyle(document.body)
    return [lum(s.backgroundColor), lum(s.color)]
  })
  expect(bg).toBeLessThan(80)
  expect(fg).toBeGreaterThan(160)
})
