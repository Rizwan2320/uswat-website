/**
 * Each role gets its own buttons and status line on a document (slice 3aa, owner report 2026-11-20).
 * Same setup as editor-flows.e2e.spec.ts (pnpm payload run tests/e2e/support/setup.ts).
 * The rules themselves are in tests/unit/workflowRules.unit.spec.ts; this checks them on a real screen.
 */
import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'

const BASE = 'http://localhost:3000'
const fx = JSON.parse(readFileSync('/tmp/uswat-e2e/fixtures.json', 'utf8')) as Record<string, any>
const SHOTS = process.env.SHOTS_DIR

async function signIn(page: Page, email: string) {
  await page.goto(`${BASE}/admin/login`)
  await page.fill('#field-email', email)
  await page.fill('#field-password', fx.password)
  await page.click('button[type=submit]')
  await page.waitForURL(/\/admin(?!\/login)/, { timeout: 30_000 })
}
const open = async (page: Page, id: string | number, collection = 'notices') => {
  await page.goto(`${BASE}/admin/collections/${collection}/${id}`)
  await expect(page.getByRole('region', { name: 'Item status' })).toBeVisible({ timeout: 60_000 })
}
/** Payload locks a document for a few minutes after someone had it open; the approver may take over. */
const takeOverIfLocked = async (page: Page) => {
  const take = page.locator('dialog#document-locked').getByRole('button', { name: /Take over/i })
  // The prompt appears a moment after the page loads, and only if the other person had it open.
  const shown = await take.waitFor({ state: 'visible', timeout: 6_000 }).then(
    () => true,
    () => false,
  )
  if (shown) await take.click()
}
const bar = (page: Page) => page.getByRole('region', { name: 'Item status' })
const btn = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
/** A click before the page has hydrated does nothing, so press again until the banner shows the result. */
const press = async (page: Page, name: string, expected: string | RegExp) => {
  await expect(async () => {
    const b = btn(page, name)
    if (await b.count()) await b.click({ timeout: 2_000 })
    await expect(bar(page)).toContainText(expected, { timeout: 4_000 })
  }).toPass({ timeout: 60_000 })
}
const shot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: false })
}

test.describe.configure({ mode: 'serial' })

test('editor: sees Send for review, no Approve, no Publish', async ({ page }) => {
  await signIn(page, fx.editor)
  await open(page, fx.flowNotice.id)
  await expect(bar(page)).toContainText('Draft')
  await expect(btn(page, 'Send for review')).toBeVisible()
  await expect(btn(page, 'Approve')).toHaveCount(0)
  await expect(btn(page, 'Send back')).toHaveCount(0)
  await expect(btn(page, 'Publish')).toHaveCount(0)
  await expect(btn(page, 'Publish')).toHaveCount(0)
  await shot(page, 'editor-draft')
})

test('contributor: own draft has no step buttons and no Publish', async ({ page }) => {
  await signIn(page, fx.contributor)
  await open(page, fx.ownNotice.id)
  await expect(bar(page)).toContainText('ask an editor')
  await expect(bar(page).getByRole('button')).toHaveCount(0)
  await expect(btn(page, 'Publish')).toHaveCount(0)
  await shot(page, 'contributor-draft')
})

test('auditor: read only banner and no buttons', async ({ page }) => {
  await signIn(page, fx.auditor)
  await open(page, fx.flowNotice.id)
  await expect(bar(page)).toContainText('Read only')
  await expect(bar(page).getByRole('button')).toHaveCount(0)
  await expect(btn(page, 'Publish')).toHaveCount(0)
  await shot(page, 'auditor-read-only')
})

test('approver: another person’s unsent draft has nothing to approve; their own draft can only be sent', async ({
  page,
}) => {
  await signIn(page, fx.approver)
  await open(page, fx.ownNotice.id) // the contributor's draft
  await expect(bar(page)).toContainText('nothing for you to approve')
  await expect(bar(page).getByRole('button')).toHaveCount(0)
  await expect(btn(page, 'Approve')).toHaveCount(0)
  await shot(page, 'approver-others-draft')
  await open(page, fx.approverDraft.id)
  await expect(bar(page)).toContainText('nobody approves their own work')
  await expect(btn(page, 'Send for review')).toBeVisible()
  await expect(btn(page, 'Approve')).toHaveCount(0)
  await shot(page, 'approver-own-draft')
})

test('whole path: editor sends, approver sends back with a note, editor fixes and sends again, approver publishes', async ({
  browser,
}) => {
  // Six sign-ins and two archive steps after the old ending: more than the default 30 seconds.
  test.setTimeout(120_000)
  const ed = await browser.newPage()
  await signIn(ed, fx.editor)
  await open(ed, fx.flowNotice.id)
  await press(ed, 'Send for review', 'Sent. Your approver sees it under Waiting for review')
  await expect(bar(ed).getByRole('button')).toHaveCount(0)
  await shot(ed, 'editor-sent')
  await ed.close()

  const ap = await browser.newPage()
  await signIn(ap, fx.approver)
  await open(ap, fx.flowNotice.id)
  await takeOverIfLocked(ap)
  await expect(bar(ap)).toContainText('Waiting for your review')
  await expect(btn(ap, 'Approve')).toBeVisible()
  await expect(btn(ap, 'Send back')).toBeVisible()
  await expect(btn(ap, 'Publish')).toHaveCount(0)
  await shot(ap, 'approver-in-review')

  // Send back needs a reason: the confirm button stays off until one is typed.
  await expect(async () => {
    await btn(ap, 'Send back').click({ timeout: 2_000 })
    await expect(ap.locator('#workflow-note')).toBeVisible({ timeout: 2_000 })
  }).toPass({ timeout: 30_000 })
  await expect(btn(ap, 'Send back')).toBeDisabled()
  await shot(ap, 'approver-send-back-note')
  await ap.fill('#workflow-note', 'Please add the date of the meeting.')
  // After taking over a locked item Payload can redraw the old stage for a moment (data is saved right;
  // a reload shows it), so the proof here is that the server accepted the save and the editor's screen
  // below shows the note.
  const saved = ap.waitForResponse(
    (r) => r.request().method() === 'PATCH' && /\/api\/notices\//.test(r.url()) && r.ok(),
  )
  await btn(ap, 'Send back').click()
  await saved
  await ap.close()

  const ed2 = await browser.newPage()
  await signIn(ed2, fx.editor)
  await open(ed2, fx.flowNotice.id)
  await takeOverIfLocked(ed2)
  await expect(bar(ed2)).toContainText('Sent back: Please add the date of the meeting.')
  await shot(ed2, 'editor-sees-note')
  await press(ed2, 'Send for review', 'Sent. Your approver sees it under Waiting for review')
  await expect(bar(ed2)).not.toContainText('Sent back:')
  await ed2.close()

  const ap2 = await browser.newPage()
  await signIn(ap2, fx.approver)
  await open(ap2, fx.flowNotice.id)
  await takeOverIfLocked(ap2)
  await expect(bar(ap2)).toContainText('Waiting for your review')
  await press(ap2, 'Mark verified', 'Marked as verified')
  await press(ap2, 'Approve', /Approved\. (Before|An approver|Press)/)
  // Publish sits in the status box, next to the other steps; the top of the screen has none.
  await expect(bar(ap2).getByRole('button', { name: 'Publish', exact: true })).toBeVisible()
  await expect(btn(ap2, 'Publish')).toHaveCount(1)
  await shot(ap2, 'approver-approved')
  await bar(ap2).getByRole('button', { name: 'Publish', exact: true }).click()
  await expect(ap2.getByText(/Published|updated successfully/i).first()).toBeVisible({
    timeout: 30_000,
  })

  // The box itself must say so (the toast alone passed while the box still said Approved).
  await expect(bar(ap2)).toContainText('Published', { timeout: 30_000 })

  // Slice 3ao: archive straight after publishing (inside the five seconds that once undid it), then
  // restore. Each asks "are you sure" first, and the result is still there after a reload.
  await press(ap2, 'Archive', 'Archive it?')
  await btn(ap2, 'Yes, archive it').click()
  await expect(bar(ap2)).toContainText('Archived.', { timeout: 30_000 })
  await expect(btn(ap2, 'Restore')).toBeVisible()
  await expect(btn(ap2, 'Archive')).toHaveCount(0)
  // DEBUG-3BA (temporary): log every notice request the page sends, then on failure dump what the server holds.
  const t0 = Date.now()
  ap2.on('response', async (r) => {
    if (/\/api\/notices\//.test(r.url()) || (r.request().method() !== 'GET' && /\/api\//.test(r.url()))) {
      let b = ''
      try { b = (await r.text()).slice(0, 160).replace(/\s+/g, ' ') } catch {}
      console.log(`DBG +${Date.now() - t0}ms ${r.request().method()} ${r.status()} ${r.url().replace(BASE, '').slice(0, 110)} ${r.request().method() !== 'GET' ? (r.request().postData() ?? '').slice(0, 140) : ''} => ${b}`)
    }
  })
  console.log(`DBG +0ms reload`)
  await ap2.reload()
  try {
    await expect(bar(ap2)).toContainText('Archived', { timeout: 60_000 })
  } catch (e) {
    const login = await fetch(`${BASE}/api/users/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: fx.admin, password: fx.password }) })
    const token = ((await login.json()) as { token: string }).token
    const get = async (q: string) => (await (await fetch(`${BASE}/api/notices/${fx.flowNotice.id}${q}`, { headers: { Authorization: `JWT ${token}` } })).text()).slice(0, 400)
    console.log('DBG server draft=true :', await get('?draft=true&depth=0'))
    console.log('DBG server draft=false:', await get('?depth=0'))
    const v = await (await fetch(`${BASE}/api/notices/versions?where[parent][equals]=${fx.flowNotice.id}&sort=-createdAt&limit=6&depth=0`, { headers: { Authorization: `JWT ${token}` } })).json() as { docs: any[] }
    for (const d of v.docs) console.log('DBG version', d.id, d.createdAt, d.updatedAt, d.version?._status, d.version?.governance?.status, 'autosave', d.autosave, 'latest', d.latest)
    throw e
  }
  await takeOverIfLocked(ap2)
  await press(ap2, 'Restore', 'Restore it?')
  await btn(ap2, 'Yes, restore it').click()
  await expect(bar(ap2)).toContainText('Restored.', { timeout: 30_000 })
  await ap2.reload()
  await expect(bar(ap2)).toContainText('Published', { timeout: 60_000 })
  await expect(btn(ap2, 'Archive')).toBeVisible()
  await ap2.close()
})

test('a refused step leaves the stage as it was and says why', async ({ page }) => {
  await signIn(page, fx.editor)
  await open(page, fx.noExpiry.id, 'events')
  await btn(page, 'Send for review').click()
  await expect(page.getByText(/Take down on/).first()).toBeVisible({ timeout: 30_000 })
  await expect(bar(page)).toContainText('Draft')
  await expect(bar(page)).not.toContainText('Sent.')
  await expect(btn(page, 'Send for review')).toBeVisible()
  await shot(page, 'editor-refused')
})

test('Urdu on a phone: banner and buttons in Urdu, no sideways scroll', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
  await ctx.addCookies([{ name: 'payload-lng', value: 'ur', url: BASE }])
  const page = await ctx.newPage()
  await signIn(page, fx.editor)
  await page.goto(`${BASE}/admin/collections/events/${fx.noExpiry.id}`)
  const region = page.locator('section.workflow-bar')
  await expect(region).toBeVisible({ timeout: 60_000 })
  await expect(region).toContainText('مسودہ')
  await expect(region.getByRole('button', { name: 'جائزے کے لیے بھیجیں' })).toBeVisible()
  const sideways = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  )
  expect(sideways).toBe(false)
  await shot(page, 'editor-urdu-390')
  await ctx.close()
})
