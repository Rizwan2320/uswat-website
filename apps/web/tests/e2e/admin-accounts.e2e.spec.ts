/**
 * Creating heads and coordinators from the dashboard (slice 3bc), as the owner would do it by hand:
 *  - a department still in draft offers no "Create head account" button;
 *  - a named, published department does, and the form it opens says which page the account opens;
 *  - the Role box offers the roles by their new names and does not offer Site Manager;
 *  - the platform admin has a list of every programme with a "Create coordinator account" button;
 *  - the new head can sign in and sees the coordinators of their own programmes.
 * The people and records are made here, through the API, with names no other spec uses. Imports no
 * application code. Needs the app on localhost:3000 and the seeded people (tests/e2e/support/setup.ts).
 */
import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'

const BASE = 'http://localhost:3000'
const fx = JSON.parse(readFileSync('/tmp/uswat-e2e/fixtures.json', 'utf8')) as { password: string; admin: string }
const run = Date.now().toString(36)
const DEPT = `E2E Department of Accounts ${run}`
const PROG = `E2E Programme of Accounts ${run}`
const HEAD_EMAIL = `head.${run}@example.invalid`
const HEAD_PASSWORD = `Head-${run}-Pass-1234!`

test.use({ viewport: { width: 1440, height: 900 } })
test.describe.configure({ mode: 'serial' })

let token = ''
let blankId = 0
let deptId = 0

const api = async (method: string, path: string, body?: unknown) => {
  const res = await fetch(`${BASE}/api${path}`, {
    method,
    headers: { 'content-type': 'application/json', Authorization: `JWT ${token}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text = await res.text()
  if (!res.ok) throw new Error(`${method} ${path} ${res.status} ${text.slice(0, 300)}`)
  return JSON.parse(text) as { doc: { id: number } }
}

/** A new item starts as a draft; an admin takes it draft -> approved -> verified -> published. */
async function createPublished(collection: string, body: Record<string, unknown>): Promise<number> {
  const { doc } = await api('POST', `/${collection}?draft=true`, body)
  const id = doc.id
  await api('PATCH', `/${collection}/${id}`, { governance: { status: 'approved', source: 'https://example.invalid/e2e-source' } })
  await api('PATCH', `/${collection}/${id}`, { governance: { verificationStatus: 'verified' } })
  await api('PATCH', `/${collection}/${id}`, { _status: 'published', governance: { status: 'published' } })
  return id
}

async function signIn(page: Page, email: string, password: string) {
  await page.goto(`${BASE}/admin/login`)
  await page.fill('input[name=email]', email)
  await page.fill('input[name=password]', password)
  await page.click('button[type=submit]')
  await page.waitForURL(/\/admin\/?$/, { timeout: 60_000 })
  await expect(page.locator('aside.nav')).not.toHaveAttribute('inert', '', { timeout: 15_000 })
}

test.beforeAll(async () => {
  const login = await fetch(`${BASE}/api/users/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: fx.admin, password: fx.password }),
  })
  token = ((await login.json()) as { token: string }).token
  blankId = (await api('POST', '/departments?draft=true', {})).doc.id
  deptId = await createPublished('departments', { name: DEPT })
  await createPublished('programmes', { name: PROG, department: deptId })
})

const headRow = (page: Page, name: string) => page.locator('.accounts__table tbody tr').filter({ hasText: name })

test('a department still in draft offers no Create head account button', async ({ page }) => {
  await signIn(page, fx.admin, fx.password)
  const row = headRow(page, `Untitled (#${blankId})`)
  await expect(row).toBeVisible()
  await expect(row.getByRole('link', { name: 'Name and publish it first' })).toBeVisible()
  await expect(row.getByRole('link', { name: /Create head account|Add another head/ })).toHaveCount(0)
})

test('a published department opens a head form that names the page, and the Role box has the new names', async ({
  page,
}) => {
  await signIn(page, fx.admin, fx.password)
  await headRow(page, DEPT).getByRole('link', { name: 'Create head account' }).click()
  await page.waitForURL(/\/admin\/collections\/users\/create/)
  const top = page.locator('.account-for')
  await expect(top).toContainText(DEPT)
  await expect(top).not.toContainText('Untitled')

  const role = page.locator('#field-role')
  await expect(role).toContainText('Head of department or office')
  await role.click()
  const menu = page.locator('.rs__menu')
  await expect(menu).toContainText('Programme coordinator')
  await expect(menu).toContainText('Platform Admin')
  await expect(menu).toContainText('Contributor')
  await expect(menu).not.toContainText('Site Manager')
  await expect(menu).not.toContainText('Approver')
  await page.keyboard.press('Escape')

  await page.fill('#field-name', `Head ${run}`)
  await page.fill('#field-email', HEAD_EMAIL)
  await page.fill('#field-password', HEAD_PASSWORD)
  await page.fill('#field-confirm-password', HEAD_PASSWORD)
  await page.getByRole('button', { name: 'Save' }).first().click()
  await page.waitForURL(/\/admin\/collections\/users\/\d+/, { timeout: 30_000 })

  await page.goto(`${BASE}/admin`)
  await expect(headRow(page, DEPT)).toContainText(HEAD_EMAIL)
})

test('the platform admin has every programme with a Create coordinator account button', async ({ page }) => {
  await signIn(page, fx.admin, fx.password)
  const board = page.locator('.accounts--coordinators')
  await expect(board.getByRole('heading', { name: /Programme coordinators/ })).toBeVisible()
  const item = board.locator('li').filter({ hasText: PROG })
  await expect(item).toContainText(DEPT)
  await item.getByRole('link', { name: 'Create coordinator account' }).click()
  await page.waitForURL(/\/admin\/collections\/users\/create/)
  await expect(page.locator('.account-for')).toContainText(PROG)
  await expect(page.locator('#field-role')).toContainText('Programme coordinator')
})

test('the new head signs in and sees the coordinators of their own programme', async ({ page }) => {
  await signIn(page, HEAD_EMAIL, HEAD_PASSWORD)
  const board = page.locator('.accounts--coordinators')
  await expect(board.getByRole('heading', { name: 'Coordinators of your programmes' })).toBeVisible()
  await expect(board).toContainText(PROG)
  // a head may give only the roles of their own team
  await page.goto(`${BASE}/admin/collections/users/create`)
  const menu = page.locator('.rs__menu')
  // The first click can land before the page has finished loading, so click again until the list opens.
  await expect(async () => {
    await page.locator('#field-role').click()
    await expect(menu).toBeVisible({ timeout: 2_000 })
  }).toPass({ timeout: 20_000 })
  await expect(menu).toContainText('Programme coordinator')
  await expect(menu).toContainText('Contributor')
  await expect(menu).not.toContainText('Platform Admin')
  await expect(menu).not.toContainText('Site Manager')
})
