/**
 * Shared bits for the journey specs (slice 3az). These specs import no application code: they talk to the
 * running site the way a person or another program would, over HTTP and in a browser.
 * Needs a running production build on localhost:3000 and the people from tests/e2e/support/setup.ts.
 */
import { expect, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'

export const BASE = 'http://localhost:3000'

export const fx = JSON.parse(readFileSync('/tmp/uswat-e2e/fixtures.json', 'utf8')) as {
  password: string
  editor: string
  approver: string
  admin: string
  contributor: string
  auditor: string
  siteManager: string
  financeEditor: string
  page: { id: number; title: string }
  notice: { id: number; title: string }
  flowNotice: { id: number; title: string }
  ownNotice: { id: number; title: string }
  approverDraft: { id: number; title: string }
}

let n = 0
export const uniq = (label: string) => `${label}-${Date.now().toString(36)}${++n}`

/** Logs in through the REST API and returns the token (no browser, no cookie jar). */
export async function tokenFor(email: string): Promise<string> {
  const r = await fetch(`${BASE}/api/users/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: fx.password }),
  })
  if (!r.ok) throw new Error(`login ${email}: ${r.status}`)
  return ((await r.json()) as { token: string }).token
}

type Json = any
/** A REST call as a role (token) or as nobody (token omitted). Returns the status and the parsed body. */
export async function rest(
  method: string,
  path: string,
  opts: { token?: string; body?: unknown } = {},
): Promise<{ status: number; json: Json; headers: Headers }> {
  const r = await fetch(`${BASE}/api/${path}`, {
    method,
    headers: {
      ...(opts.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(opts.token ? { Authorization: `JWT ${opts.token}` } : {}),
    },
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  })
  const text = await r.text()
  let json: Json = null
  try {
    json = JSON.parse(text)
  } catch {
    json = text
  }
  return { status: r.status, json, headers: r.headers }
}

/** A plain GET of a public address, no cookies. */
export async function pub(path: string): Promise<{ status: number; text: string; headers: Headers }> {
  const r = await fetch(`${BASE}${path}`, { redirect: 'manual' })
  return { status: r.status, text: await r.text(), headers: r.headers }
}

export async function signIn(page: Page, email: string) {
  await page.goto(`${BASE}/admin/login`)
  await page.fill('#field-email', email)
  await page.fill('#field-password', fx.password)
  await page.click('button[type="submit"]')
  await page.waitForURL(`${BASE}/admin`)
  await expect(page.locator('.editor-dashboard')).toBeVisible()
}

/** Poll until the check passes, within `ms` (default 30 s). Never a fixed sleep. */
export const within = <T>(fn: () => Promise<T>, ms = 30_000) =>
  expect.poll(fn, { timeout: ms, intervals: [500, 1000, 2000] })
