/**
 * Creates a DRAFT record for every page that is built on the website (slice 3be), so the account forms and the
 * dashboard can list them: 27 departments, 51 programmes and the offices, from `src/site/builtPages.ts`.
 *   pnpm seed:built-pages           create what is missing
 *   pnpm seed:built-pages --dry     print what would be created, write nothing
 * A database on this machine, or a hosted one only behind the two confirmations of `assertDraftSeedTarget` (ADR-0035):
 * SEED_BUILT_PAGES=true|dry and SEED_BUILT_PAGES_CONFIRM_HOST equal to the database host. On Vercel the build runs it
 * when SEED_BUILT_PAGES is set; `dry` counts and writes nothing. Drafts only: nothing here is published, and
 * publishing still needs a source and a verification (rule 3). A record found by its slug is left exactly as it is,
 * so a re-run never overwrites an edit. Acts as the system; no secret is read or printed.
 */
import type { Payload } from 'payload'

import { assertDraftSeedTarget } from '../../../scripts/import/writer'

import { builtPages, type BuiltPages } from '../src/site/builtPages'

type Row = Record<string, unknown>
const CONTEXT = { disableRevalidate: true }

export type BuiltPagesReport = { created: Record<string, number>; existing: Record<string, number>; total: number }

type Collection = 'departments' | 'programmes' | 'offices'

async function idOf(payload: Payload, collection: Collection, slug: string): Promise<number | string | null> {
  const found = await payload.find({
    collection,
    where: { slug: { equals: slug } },
    limit: 1,
    depth: 0,
    draft: true,
    locale: 'en',
    overrideAccess: true,
  })
  return (found.docs[0] as unknown as { id: number | string } | undefined)?.id ?? null
}

/** Creates the missing draft records. Departments first (programmes link to them), then programmes, then offices. */
export async function applyBuiltPages(
  payload: Payload,
  { dry = false, pages = builtPages() }: { dry?: boolean; pages?: BuiltPages } = {},
): Promise<BuiltPagesReport> {
  const report: BuiltPagesReport = {
    created: { departments: 0, programmes: 0, offices: 0 },
    existing: { departments: 0, programmes: 0, offices: 0 },
    total: 0,
  }

  const make = async (collection: Collection, slug: string, data: Row): Promise<void> => {
    if ((await idOf(payload, collection, slug)) != null) {
      report.existing[collection] += 1
      return
    }
    report.created[collection] += 1
    if (dry) return
    await payload.create({
      collection,
      // `generateSlug: false` keeps the slug the code pages already use instead of one made from the name.
      data: { ...data, slug, generateSlug: false, _status: 'draft' } as never,
      draft: true,
      locale: 'en',
      context: CONTEXT,
      overrideAccess: true,
    })
  }

  for (const d of pages.departments) await make('departments', d.slug, { name: d.name })
  for (const p of pages.programmes) {
    const department = dry ? null : await idOf(payload, 'departments', p.department)
    if (!dry && department == null) throw new Error(`Programme ${p.slug}: its department ${p.department} has no record`)
    await make('programmes', p.slug, { name: p.name, ...(department != null ? { department } : {}) })
  }
  for (const o of pages.offices)
    await make('offices', o.slug, { name: o.name, group: o.group, governance: { ownerOffice: o.ownerOffice } })

  report.total = pages.departments.length + pages.programmes.length + pages.offices.length
  return report
}

async function main(): Promise<void> {
  const route = assertDraftSeedTarget(process.env.DATABASE_URL, process.env)
  const dry = process.argv.slice(2).includes('--dry') || process.env.SEED_BUILT_PAGES === 'dry'
  const { getPayload } = await import('payload')
  const payload = await getPayload({ config: await (await import('../src/payload.config')).default })
  console.log(JSON.stringify({ route, dry, ...(await applyBuiltPages(payload, { dry })) }, null, 1))
}

if (process.argv[1]?.endsWith('seed-built-pages.ts')) {
  main().then(
    () => process.exit(0),
    (e) => {
      console.error(e instanceof Error ? e.message : e)
      process.exit(1)
    },
  )
}
