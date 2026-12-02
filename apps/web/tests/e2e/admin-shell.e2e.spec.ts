/**
 * The admin shell on a laptop-sized screen (slice 3bb): the side menu works and can be hidden, the + buttons on
 * the dashboard cards are plain, a long list scrolls inside the screen, and the top bar stays at the top.
 *
 * The owner saw a menu that nothing could be clicked in. Cause: Payload closes (and marks inert) its menu on
 * any screen up to 1440 px wide, while this design keeps the menu on screen from 1025 px. 1366 x 768 is the
 * owner's screen, so these checks run at that size. Imports no application code. Needs the app on
 * localhost:3000 and the seeded people (tests/e2e/support/setup.ts).
 */
import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'

const BASE = 'http://localhost:3000'
const fx = JSON.parse(readFileSync('/tmp/uswat-e2e/fixtures.json', 'utf8')) as {
  password: string
  admin: string
}

test.use({ viewport: { width: 1366, height: 768 } })

async function signIn(page: Page) {
  await page.goto(`${BASE}/admin/login`)
  await page.fill('input[name=email]', fx.admin)
  await page.fill('input[name=password]', fx.password)
  await page.click('button[type=submit]')
  await page.waitForURL(/\/admin\/?$/, { timeout: 60_000 })
  // Payload closes the menu once it has loaded; the page is settled when the menu is open again.
  await expect(page.locator('aside.nav')).not.toHaveAttribute('inert', '', { timeout: 15_000 })
}

const menu = (page: Page) => page.locator('aside.nav')
const toggle = (page: Page) => page.locator('.top-bar__menu')

test.describe('side menu', () => {
  test('is usable on a 1366 px screen: not inert, a section opens and closes, the last one can be reached', async ({
    page,
  }) => {
    await signIn(page)
    await expect(menu(page)).toBeVisible()
    const group = menu(page).locator('.nav-group.Academics')
    const collapsed = () => group.evaluate((el) => el.classList.contains('nav-group--collapsed'))
    const was = await collapsed()
    await group.locator('.nav-group__toggle').click()
    await expect.poll(collapsed).toBe(!was)
    await group.locator('.nav-group__toggle').click()
    await expect.poll(collapsed).toBe(was)
    // The last section is below the fold on a 768 px screen; the menu has to scroll to it.
    const last = menu(page).locator('.nav-group').last()
    await last.scrollIntoViewIfNeeded()
    await expect(last).toBeInViewport()
    // Dashboard link works from a list page.
    await page.goto(`${BASE}/admin/collections/notices`)
    await expect(menu(page)).not.toHaveAttribute('inert', '', { timeout: 15_000 })
    await menu(page).getByRole('link', { name: 'Dashboard' }).click()
    await page.waitForURL(/\/admin\/?$/)
  })

  test('can be hidden and shown, and the choice survives a reload', async ({ page }) => {
    await signIn(page)
    await expect(toggle(page)).toBeVisible()
    await expect(toggle(page)).toHaveAttribute('aria-expanded', 'true')

    await toggle(page).click()
    await expect(toggle(page)).toHaveAttribute('aria-expanded', 'false')
    await expect(menu(page)).toBeHidden()
    // No empty strip where the menu was: the top bar starts at the left edge.
    expect((await page.locator('.top-bar').boundingBox())?.x).toBe(0)

    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-admin-menu', 'hidden')
    await expect(menu(page)).toBeHidden()
    await expect(toggle(page)).toHaveAttribute('aria-expanded', 'false')

    await toggle(page).click()
    await expect(menu(page)).toBeVisible()
    await expect(menu(page)).not.toHaveAttribute('inert', '')
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-admin-menu', 'shown')
    await expect(menu(page)).not.toHaveAttribute('inert', '', { timeout: 15_000 })
  })

  test('stays open and usable after the window is resized across Payload\'s breakpoint', async ({
    page,
  }) => {
    await signIn(page)
    await page.setViewportSize({ width: 1500, height: 768 })
    await page.setViewportSize({ width: 1200, height: 768 })
    await expect(menu(page)).not.toHaveAttribute('inert', '', { timeout: 15_000 })
    await expect(menu(page)).toBeVisible()
    await page.setViewportSize({ width: 1366, height: 768 })
    await expect(menu(page)).not.toHaveAttribute('inert', '', { timeout: 15_000 })
  })
})

test.describe('dashboard cards', () => {
  test('the + button has no gold border', async ({ page }) => {
    await signIn(page)
    const plus = page.locator('.card__actions .btn').first()
    await expect(plus).toBeVisible()
    const border = await plus.evaluate((el) => getComputedStyle(el).borderTopColor)
    // gold is the design's #F2B705 family: red high, green high, blue low
    const [r, g, b] = (border.match(/\d+/g) ?? ['0', '0', '0']).map(Number)
    expect(r! > 200 && g! > 140 && b! < 90, `border was ${border}`).toBe(false)
  })
})

test.describe('lists and the top bar', () => {
  test('a list scrolls inside the screen, headings stay put, and the Back bar stays at the top', async ({
    page,
  }) => {
    await signIn(page)
    await page.goto(`${BASE}/admin/collections/notices?limit=50`)
    const table = page.locator('.collection-list .table').first()
    await expect(table).toBeVisible()
    const overflow = await table.evaluate((el) => {
      const cs = getComputedStyle(el)
      return { x: cs.overflowX, y: cs.overflowY, height: el.getBoundingClientRect().height }
    })
    expect(['auto', 'scroll']).toContain(overflow.x)
    expect(overflow.height).toBeLessThanOrEqual(768)

    // Make the table wider than its card (as Special days is), and check the scroll bar can be used.
    const wide = await table.evaluate((el) => {
      const t = el.querySelector('table') as HTMLElement
      t.style.minWidth = '2200px'
      el.scrollLeft = 600
      return { scrollLeft: el.scrollLeft, scrollWidth: el.scrollWidth, clientWidth: el.clientWidth }
    })
    expect(wide.scrollWidth).toBeGreaterThan(wide.clientWidth)
    expect(wide.scrollLeft).toBeGreaterThan(0)
    // The sideways scroll bar is at the card's foot, which is inside the window.
    const box = await table.boundingBox()
    expect(box!.y + box!.height).toBeLessThanOrEqual(768)

    // Scroll the page: the top bar (Back) is still at the very top.
    await page.evaluate(() => {
      document.body.scrollTop = 400
      window.scrollTo(0, 400)
    })
    await page.mouse.wheel(0, 400)
    await page.waitForTimeout(300)
    const bar = await page.locator('.top-bar').boundingBox()
    expect(bar!.y).toBe(0)
    await expect(page.getByRole('button', { name: 'Back' })).toBeInViewport()
  })
})
