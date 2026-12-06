/**
 * The Accounts section of the side menu (slice 3bd), as the owner would use it by hand:
 *  - a platform admin sees "Accounts" with three links; a head does not;
 *  - each link opens the new-account form with the right role and a dropdown of pages;
 *  - a head, a coordinator and a contributor (with a chosen page) are created from those forms;
 *  - the contributor, signed in, sees and edits only the page they were given.
 * Records and people are made here, through the API, with names no other spec uses. Imports no application code.
 * Needs the app on localhost:3000 and the seeded people (tests/e2e/support/setup.ts).
 */
import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'

const BASE = 'http://localhost:3000'
const fx = JSON.parse(readFileSync('/tmp/uswat-e2e/fixtures.json', 'utf8')) as {
  password: string
  admin: string
  approver: string
}
const run = Date.now().toString(36)
const DEPT = `E2E Department of Menu ${run}`
const OTHER = `E2E Department of Other ${run}`
const PROG = `E2E Programme of Menu ${run}`
const PASSWORD = `Pass-${run}-1234!`
const email = (who: string) => `${who}.${run}@example.invalid`

test.use({ viewport: { width: 1440, height: 900 } })
test.describe.configure({ mode: 'serial' })

let token = ''
let deptId = 0
let otherId = 0
let progId = 0

const api = async (method: string, path: string, body?: unknown, jwt = token) => {
  const res = await fetch(`${BASE}/api${path}`, {
    method,
    headers: { 'content-type': 'application/json', Authorization: `JWT ${jwt}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text = await res.text()
  if (!res.ok) throw new Error(`${method} ${path} ${res.status} ${text.slice(0, 300)}`)
  return JSON.parse(text) as { doc: { id: number }; docs?: { id: number }[] }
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

test.beforeAll(async () => {
  const login = await fetch(`${BASE}/api/users/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: fx.admin, password: fx.password }),
  })
  token = ((await login.json()) as { token: string }).token
  deptId = await createPublished('departments', { name: DEPT })
  // a draft: published pages are public, so only an unpublished one shows what the contributor may not see
  otherId = (await api('POST', '/departments?draft=true', { name: OTHER })).doc.id
  progId = await createPublished('programmes', { name: PROG, department: deptId })
  await createPublished('departments', { name: `Sample Department of E2E ${run}` })
})

test('a platform admin sees the Accounts section with three links; a head sees two (slice 3bf)', async ({ page }) => {
  await signIn(page, fx.admin, fx.password)
  const nav = page.locator('aside.nav .accounts-nav')
  await expect(nav).toContainText('Accounts')
  await expect(nav.locator('a[data-account=head]')).toContainText('Head of department or office')
  await expect(nav.locator('a[data-account=coordinator]')).toContainText('Programme coordinator')
  await expect(nav.locator('a[data-account=contributor]')).toContainText('Contributor')
  await page.screenshot({ path: '/tmp/uswat-e2e/shots/3bd-menu.png' })
  await page.context().clearCookies()
  await signIn(page, fx.approver, fx.password)
  const headNav = page.locator('aside.nav .accounts-nav')
  await expect(headNav.locator('a[data-account=coordinator]')).toBeVisible()
  await expect(headNav.locator('a[data-account=contributor]')).toBeVisible()
  await expect(headNav.locator('a[data-account=head]')).toHaveCount(0)
})

test('Head of department or office: choose a department from the dropdown and save', async ({ page }) => {
  await signIn(page, fx.admin, fx.password)
  await page.locator('a[data-account=head]').click()
  await page.waitForURL(/for=head$/)
  const chooser = page.locator('.account-for__chooser select')
  await expect(chooser).toBeVisible()
  const options = await chooser.locator('option').allTextContents()
  expect(options).toContain(DEPT)
  expect(options).toContain(`${OTHER} (draft)`)
  await chooser.selectOption(`departments:${deptId}`)
  await expect(page.locator('#field-role')).toContainText('Head of department or office')
  await expect(page.locator('.office-picker')).toContainText(DEPT)
  // "Pages they work on" is for a contributor only: it goes once the form has seen the role change
  await expect(page.locator('.page-picker')).toHaveCount(0, { timeout: 10_000 })
  await page.screenshot({ path: '/tmp/uswat-e2e/shots/3bd-head-form.png', fullPage: true })
  await fillPerson(page, 'head')
})

test('Programme coordinator: choose a programme from the dropdown and save', async ({ page }) => {
  await signIn(page, fx.admin, fx.password)
  await page.locator('a[data-account=coordinator]').click()
  await page.waitForURL(/for=coordinator$/)
  const chooser = page.locator('.account-for__chooser select')
  await expect(chooser).toBeVisible()
  const options = await chooser.locator('option').allTextContents()
  expect(options).toContain(PROG)
  // the programme sits under its department
  await expect(chooser.locator(`optgroup[label="${DEPT}"] option`, { hasText: PROG })).toHaveCount(1)
  await chooser.selectOption(String(progId))
  await expect(page.locator('#field-role')).toContainText('Programme coordinator')
  await expect(page.locator('.page-picker')).toHaveCount(0, { timeout: 10_000 })
  await page.screenshot({ path: '/tmp/uswat-e2e/shots/3bd-coordinator-form.png', fullPage: true })
  await fillPerson(page, 'coord')
})

test('Contributor: choose pages from the dropdown and save', async ({ page }) => {
  await signIn(page, fx.admin, fx.password)
  await page.locator('a[data-account=contributor]').click()
  await page.waitForURL(/for=contributor$/)
  await expect(page.locator('#field-role')).toContainText('Contributor')
  const add = page.locator('.page-picker__row select')
  await expect(add).toBeEnabled({ timeout: 20_000 })
  const options = await add.locator('option').allTextContents()
  expect(options).toContain(DEPT)
  expect(options).toContain(OTHER)
  expect(options).toContain(PROG)
  await add.selectOption(`departments:${deptId}`)
  await expect(page.locator('.page-picker__chips')).toContainText(DEPT)
  // a chosen page is no longer offered
  expect(await add.locator('option').allTextContents()).not.toContain(DEPT)
  await page.screenshot({ path: '/tmp/uswat-e2e/shots/3bd-contributor-form.png', fullPage: true })
  await fillPerson(page, 'contrib')
  await expect(page.locator('.page-picker__chips')).toContainText(DEPT)
})

test('the contributor sees and edits only the page they were given', async ({ page }) => {
  const login = await fetch(`${BASE}/api/users/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: email('contrib'), password: PASSWORD }),
  })
  const jwt = ((await login.json()) as { token: string }).token
  const list = await api('GET', '/departments?draft=true&limit=500&depth=0', undefined, jwt)
  const ids = (list.docs ?? []).map((d) => d.id)
  expect(ids).toContain(deptId)
  expect(ids).not.toContain(otherId)

  await signIn(page, email('contrib'), PASSWORD)
  await page.goto(`${BASE}/admin/collections/departments/${deptId}`)
  const name = page.locator('#field-name')
  await expect(name).toHaveValue(DEPT)
  await name.fill(`${DEPT} edited`)
  // drafts save themselves; wait until the contributor's own session reads the new name back
  await expect
    .poll(
      async () => {
        const res = await fetch(`${BASE}/api/departments/${deptId}?draft=true&depth=0&locale=en`, {
          headers: { Authorization: `JWT ${jwt}` },
        })
        return res.ok ? ((await res.json()) as { name?: string }).name : res.status
      },
      { timeout: 30_000 },
    )
    .toBe(`${DEPT} edited`)
  await page.screenshot({ path: '/tmp/uswat-e2e/shots/3bd-contributor-edit.png' })

  // the other department is not theirs: no way in, and no way to save
  const other = await fetch(`${BASE}/api/departments/${otherId}?draft=true`, {
    headers: { Authorization: `JWT ${jwt}` },
  })
  expect(other.status).toBeGreaterThanOrEqual(400)
  const write = await fetch(`${BASE}/api/departments/${otherId}?draft=true`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json', Authorization: `JWT ${jwt}` },
    body: JSON.stringify({ name: 'Not mine' }),
  })
  expect(write.status).toBeGreaterThanOrEqual(400)
})

test('"Accounts already created" opens each kind of account, in the same words as the create links', async ({ page }) => {
  await signIn(page, fx.admin, fx.password)
  const nav = page.locator('aside.nav .accounts-nav')
  await expect(nav).toContainText('Accounts already created')
  const open = async (kind: string) => {
    await nav.locator(`a[data-account-list=${kind}]`).click()
    await page.waitForURL(/\/collections\/users\?.*role/)
  }
  await open('head')
  await expect(page.getByText(email('head')).first()).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText(email('coord'))).toHaveCount(0)
  await expect(page.locator('.collection-list, .template-default__wrap').first()).toContainText('Head of department or office')
  await page.screenshot({ path: '/tmp/uswat-e2e/shots/3bd-accounts-heads.png', fullPage: true })
  await open('coordinator')
  await expect(page.getByText(email('coord')).first()).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText(email('head'))).toHaveCount(0)
  await open('contributor')
  await expect(page.getByText(email('contrib')).first()).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText(email('coord'))).toHaveCount(0)
})

test('Accounts is shut until pressed, and keeps the choice after a reload (slice 3bq)', async ({ page }) => {
  await signIn(page, fx.admin, fx.password, false)
  const nav = page.locator('aside.nav .accounts-nav')
  const link = nav.locator('a[data-account=coordinator]')
  const toggle = nav.locator('.nav-group__toggle')
  await expect(toggle).toBeVisible()
  await expect(link).toBeHidden()
  // A press made before the page has finished starting up does nothing, so it is repeated only while the group is shut.
  await expect(async () => {
    if (!(await link.isVisible())) await toggle.click()
    await expect(link).toBeVisible({ timeout: 2_000 })
  }).toPass({ timeout: 20_000 })
  await page.screenshot({ path: '/tmp/uswat-e2e/shots/3bf-accounts-open.png' })
  await page.reload()
  await expect(page.locator('aside.nav')).not.toHaveAttribute('inert', '', { timeout: 15_000 })
  await expect(link).toBeVisible()
  await toggle.click()
  await expect(link).toBeHidden()
  await page.reload()
  await expect(page.locator('aside.nav')).not.toHaveAttribute('inert', '', { timeout: 15_000 })
  await page.waitForTimeout(1500)
  await expect(link).toBeHidden()
})

test('Accounts is the last section and stays shut when other sections and pages are opened (slice 3bn, 3bq)', async ({ page }) => {
  await signIn(page, fx.admin, fx.password, false)
  const groups = page.locator('aside.nav .nav-group')
  await expect(groups.last().locator('.nav-group__label')).toHaveText('Accounts')
  const link = page.locator('aside.nav .accounts-nav a[data-account=coordinator]')
  await expect(link).toBeHidden()
  // Close and open another section, then open the Special days list and the Users list: Accounts stays as it was.
  const other = page.locator('aside.nav .nav-group').nth(1).locator('.nav-group__toggle')
  await other.click()
  await other.click()
  await page.locator('aside.nav a[href$="/collections/special-days"]').first().click()
  await page.waitForTimeout(4000)
  await expect(link).toBeHidden()
  await page.goto(`${BASE}/admin/collections/users`)
  await expect(page.locator('aside.nav')).not.toHaveAttribute('inert', '', { timeout: 15_000 })
  await page.waitForTimeout(3000)
  await expect(link).toBeHidden()
})

test('the head dropdown lists real department names and leaves the Sample ones out (slice 3bh)', async ({ page }) => {
  await signIn(page, fx.admin, fx.password)
  await page.locator('a[data-account=head]').click()
  await page.waitForURL(/for=head$/)
  const chooser = page.locator('.account-for__chooser select')
  await expect(chooser.locator('option', { hasText: DEPT })).toHaveCount(1, { timeout: 30_000 })
  const options = await chooser.locator('option').allTextContents()
  expect(options.filter((o) => /^sample\b/i.test(o.trim()))).toEqual([])
})
