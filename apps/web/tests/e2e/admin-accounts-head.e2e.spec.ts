/**
 * Accounts for a head of department (slice 3bf), as the owner would use it by hand:
 *  - the head's menu has Accounts with Programme coordinator and Contributor, and the two lists, but no head link;
 *  - the coordinator dropdown holds only the programmes of the head's own department;
 *  - the contributor's page picker holds only pages of the head's own department;
 *  - a coordinator and a contributor (with a page) are created from those forms, and the server holds what was saved.
 * Records and people are made through the API with names no other spec uses. Imports no application code.
 * Needs the app on localhost:3000 and the seeded people (tests/e2e/support/setup.ts).
 */
import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'

const BASE = 'http://localhost:3000'
const fx = JSON.parse(readFileSync('/tmp/uswat-e2e/fixtures.json', 'utf8')) as { password: string; admin: string }
const run = Date.now().toString(36)
const DEPT = `E2E Department of Head ${run}`
const OTHER = `E2E Department of Away ${run}`
const P1 = `E2E Programme One ${run}`
const P2 = `E2E Programme Two ${run}`
const AWAY = `E2E Programme Away ${run}`
const HEAD = `head.of.dept.${run}@example.invalid`
const PASSWORD = `Pass-${run}-1234!`
const email = (who: string) => `${who}.${run}@example.invalid`

test.use({ viewport: { width: 1440, height: 900 } })
test.describe.configure({ mode: 'serial' })

let token = ''
let deptId = 0
let otherId = 0
let p1 = 0
let awayId = 0

const api = async (method: string, path: string, body?: unknown, jwt = token) => {
  const res = await fetch(`${BASE}/api${path}`, {
    method,
    headers: { 'content-type': 'application/json', Authorization: `JWT ${jwt}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text = await res.text()
  if (!res.ok) throw new Error(`${method} ${path} ${res.status} ${text.slice(0, 300)}`)
  return JSON.parse(text) as { doc: { id: number }; docs?: Array<Record<string, unknown>> }
}

async function createPublished(collection: string, body: Record<string, unknown>): Promise<number> {
  const { doc } = await api('POST', `/${collection}?draft=true`, body)
  const id = doc.id
  await api('PATCH', `/${collection}/${id}`, { governance: { status: 'approved', source: 'https://example.invalid/e2e-source' } })
  await api('PATCH', `/${collection}/${id}`, { governance: { verificationStatus: 'verified' } })
  await api('PATCH', `/${collection}/${id}`, { _status: 'published', governance: { status: 'published' } })
  return id
}

async function signIn(page: Page, who: string, password: string, accountsOpen = true) {
  // The menu folds its sections the first time a browser opens the admin (NavHome). The flag below says that has
  // already happened, so a section keeps the state the person (or this test) left it in.
  // Accounts starts shut (slice 3bq). Most tests need its links, so they start with it open, once: a choice made
  // later in the test (the key already set) is kept across reloads, as for a person.
  await page.addInitScript((open: boolean) => {
    try {
      window.localStorage.setItem('uos-admin-menu-tidied-v1', '1')
      if (open && window.localStorage.getItem('uos-accounts-open-v1') === null) window.localStorage.setItem('uos-accounts-open-v1', '1')
    } catch {
      /* the flag is optional */
    }
  }, accountsOpen)
  await page.goto(`${BASE}/admin/login`)
  await page.fill('input[name=email]', who)
  await page.fill('input[name=password]', password)
  await page.click('button[type=submit]')
  await page.waitForURL(/\/admin\/?$/, { timeout: 60_000 })
  await expect(page.locator('aside.nav')).not.toHaveAttribute('inert', '', { timeout: 15_000 })
}

async function fillPerson(page: Page, who: string) {
  await page.fill('#field-name', `Person ${who} ${run}`)
  await page.fill('#field-email', email(who))
  await page.fill('#field-password', PASSWORD)
  await page.fill('#field-confirm-password', PASSWORD)
  await page.getByRole('button', { name: 'Save' }).first().click()
  await page.waitForURL(/\/admin\/collections\/users\/\d+/, { timeout: 30_000 })
}

const stored = async (who: string) =>
  (await api('GET', `/users?where[email][equals]=${encodeURIComponent(email(who))}&depth=0`)).docs?.[0] as {
    role?: string
    offices?: string[]
    programmes?: Array<number | { id: number }>
    pages?: Array<{ relationTo: string; value: number | { id: number } }>
  }

test.beforeAll(async () => {
  const login = await fetch(`${BASE}/api/users/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: fx.admin, password: fx.password }),
  })
  token = ((await login.json()) as { token: string }).token
  deptId = await createPublished('departments', { name: DEPT })
  otherId = await createPublished('departments', { name: OTHER })
  p1 = await createPublished('programmes', { name: P1, department: deptId })
  await createPublished('programmes', { name: P2, department: deptId })
  awayId = await createPublished('programmes', { name: AWAY, department: otherId })
  // The head of the first department, made the way the owner makes one: role and the department's own office.
  await api('POST', '/users', { email: HEAD, password: PASSWORD, name: `Head ${run}`, role: 'approver', offices: [DEPT.toLowerCase()] })
})

test('the head’s menu has Accounts with coordinators and contributors, and no head link', async ({ page }) => {
  await signIn(page, HEAD, PASSWORD)
  const nav = page.locator('aside.nav .accounts-nav')
  await expect(nav).toContainText('Accounts')
  await expect(nav.locator('a[data-account=coordinator]')).toContainText('Programme coordinator')
  await expect(nav.locator('a[data-account=contributor]')).toContainText('Contributor')
  await expect(nav.locator('a[data-account=head]')).toHaveCount(0)
  await expect(nav.locator('a[data-account-list=coordinator]')).toBeVisible()
  await expect(nav.locator('a[data-account-list=contributor]')).toBeVisible()
  await expect(nav.locator('a[data-account-list=head]')).toHaveCount(0)
  await page.screenshot({ path: '/tmp/uswat-e2e/shots/3bf-head-menu.png' })
})

test('the coordinator dropdown lists only the programmes of the head’s department', async ({ page }) => {
  await signIn(page, HEAD, PASSWORD)
  await page.locator('a[data-account=coordinator]').click()
  await page.waitForURL(/for=coordinator$/)
  const chooser = page.locator('.account-for__chooser select')
  await expect(chooser).toBeVisible()
  await expect(chooser.locator('option', { hasText: P1 })).toHaveCount(1)
  const options = await chooser.locator('option').allTextContents()
  expect(options).toContain(P2)
  expect(options).not.toContain(AWAY)
  // nothing from another department at all, not even a heading for it
  await expect(chooser.locator(`optgroup[label="${OTHER}"]`)).toHaveCount(0)
  await chooser.selectOption(String(p1))
  await expect(page.locator('#field-role')).toContainText('Programme coordinator')
  await page.screenshot({ path: '/tmp/uswat-e2e/shots/3bf-head-coordinator-form.png', fullPage: true })
  await fillPerson(page, 'hcoord')
  const saved = await stored('hcoord')
  expect(saved.role).toBe('editor')
  expect(saved.offices).toEqual([DEPT.toLowerCase()])
  expect((saved.programmes ?? []).map((p) => (typeof p === 'object' ? p.id : p))).toEqual([p1])
})

test('the contributor form gives a head only the pages of their own department', async ({ page }) => {
  await signIn(page, HEAD, PASSWORD)
  await page.locator('a[data-account=contributor]').click()
  await page.waitForURL(/for=contributor$/)
  await expect(page.locator('#field-role')).toContainText('Contributor')
  // the contributor works for the head's one office without anyone typing it
  await expect(page.locator('.office-picker')).toContainText(DEPT)
  const add = page.locator('.page-picker__row select')
  await expect(add).toBeEnabled({ timeout: 30_000 })
  const options = await add.locator('option').allTextContents()
  expect(options).toContain(DEPT)
  expect(options).toContain(P1)
  expect(options).not.toContain(OTHER)
  expect(options).not.toContain(AWAY)
  await add.selectOption(`departments:${deptId}`)
  await expect(page.locator('.page-picker__chips')).toContainText(DEPT)
  await page.screenshot({ path: '/tmp/uswat-e2e/shots/3bf-head-contributor-form.png', fullPage: true })
  await fillPerson(page, 'hcontrib')
  const saved = await stored('hcontrib')
  expect(saved.role).toBe('contributor')
  expect(saved.pages?.map((p) => [p.relationTo, typeof p.value === 'object' ? p.value.id : p.value])).toEqual([['departments', deptId]])
})

test('the head’s lists show their own coordinator and contributor and not other people', async ({ page }) => {
  await signIn(page, HEAD, PASSWORD)
  await page.locator('a[data-account-list=coordinator]').click()
  await page.waitForURL(/\/collections\/users\?.*role/)
  await expect(page.getByText(email('hcoord')).first()).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText(email('hcontrib'))).toHaveCount(0)
  await page.locator('a[data-account-list=contributor]').click()
  await page.waitForURL(/\/collections\/users\?.*role/)
  await expect(page.getByText(email('hcontrib')).first()).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText(email('hcoord'))).toHaveCount(0)
})

test('the server refuses a page of another department even if the form is bypassed', async () => {
  const headLogin = await fetch(`${BASE}/api/users/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: HEAD, password: PASSWORD }),
  })
  const headToken = ((await headLogin.json()) as { token: string }).token
  const mine = await stored('hcontrib')
  const res = await fetch(`${BASE}/api/users/${(mine as unknown as { id: number }).id}`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json', Authorization: `JWT ${headToken}` },
    body: JSON.stringify({ pages: [{ relationTo: 'departments', value: otherId }] }),
  })
  expect(res.status).toBe(403)
  const after = await stored('hcontrib')
  expect(after.pages).toHaveLength(1)
})
