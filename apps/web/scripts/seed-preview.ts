/**
 * One command for the preview build (ADR-0026): the test accounts, then every Sample seed, then the page content of
 * the departments and programmes (slice 3ar), as the owner account.
 *   pnpm seed:preview
 * With SEED_PAGE_CONTENT_ONLY=true only the page content step runs (seconds, not the full Sample seed).
 * With SEED_RESET_PASSWORDS=true the existing test accounts also get the password from their SEED_PASSWORD_* variable.
 * Allowed on this machine, or on a hosted database only behind the three locks in `assertSeedTarget`. On Vercel a
 * refusal or a failure prints one clear line and exits 0 so Sample data never fails a build (and a production build only
 * ever prints the refusal); on this machine it exits 1. Nothing here prints a password.
 */
import { applyAllSeeds } from '../../../scripts/import/seeds/all'
import { runFromEnv } from '../../../scripts/import/seeds/pool'
import { assertSeedTarget, type Cms } from '../../../scripts/import/writer'

import { ACCOUNTS, ensureAccounts, resetPasswords } from './seed-accounts'
import { applyPageContent } from './seed-page-content'
import { applySampleArticles } from './seed-sample-articles'
import { renderPng } from './renderPng'

async function main(): Promise<void> {
  const route = assertSeedTarget(process.env.DATABASE_URL, process.env)
  try {
    const { getPayload } = await import('payload')
    const payload = await getPayload({ config: await (await import('../src/payload.config')).default })
    const accounts = await ensureAccounts(payload, process.env)
    // SEED_RESET_PASSWORDS=true also sets the password of the test accounts that already exist, from SEED_PASSWORD_*.
    // It loosens no lock: assertSeedTarget above has already passed. Off by default; the result never holds a password.
    const passwordReset = process.env.SEED_RESET_PASSWORDS === 'true' ? await resetPasswords(payload, process.env) : 'off'
    const owner = ACCOUNTS[0].email
    const found = await payload.find({ collection: 'users', where: { email: { equals: owner } }, limit: 1, depth: 0, overrideAccess: true })
    const user = found.docs[0] as unknown as Record<string, unknown> | undefined
    if (!user) {
      console.log(JSON.stringify({ seeded: false, reason: `${owner} does not exist (set SEED_PASSWORD_OWNER)`, accounts }))
      return
    }
    // SEED_PAGE_CONTENT_ONLY=true skips the Sample seeds (the slow part, ADR-0026) and fills only the page content.
    // It loosens no lock: assertSeedTarget above has already passed.
    const pageContentOnly = process.env.SEED_PAGE_CONTENT_ONLY === 'true'
    const seeds = pageContentOnly
      ? 'skipped (SEED_PAGE_CONTENT_ONLY)'
      : await applyAllSeeds(payload as unknown as Cms, { user: { ...user, collection: 'users' } }, renderPng, Date.now(), runFromEnv(process.env))
    // Slice 3ar: the department and programme pages start from what they already show, so a head can edit it.
    // Idempotent; a section someone has edited is never overwritten.
    const pageContent = await applyPageContent(payload, { publishAs: user })
    // Faculty articles (ADR-0039): three invented ones through the real receiver, so the Articles pages have something to show.
    const articles = pageContentOnly ? 'skipped (SEED_PAGE_CONTENT_ONLY)' : await applySampleArticles(payload)
    console.log(JSON.stringify({ seeded: true, route, accounts, passwordReset, seeds, pageContent, articles }))
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e)
    if (route === 'preview') {
      console.log(JSON.stringify({ seeded: false, reason: `seed failed: ${message}` }))
      return
    }
    throw e
  }
}

main().then(
  () => process.exit(0),
  (e) => {
    // On Vercel (any environment) a refused target is a clear, harmless line, never a failed build; on this machine it fails.
    console.error(e instanceof Error ? e.message : e)
    process.exit(process.env.VERCEL_ENV ? 0 : 1)
  },
)
