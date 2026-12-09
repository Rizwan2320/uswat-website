/**
 * Fills the CMS page content of departments and programmes from the code profiles (slice 3ar), so a head or
 * coordinator starts from what the public page already shows.
 *   pnpm seed:page-content            every profile that has a record
 *   pnpm seed:page-content dcst       one department and its programmes
 *   pnpm seed:page-content dcst --publish   also publish as the local platform admin (a pilot database only)
 * Local database only (assertLocalDatabase). A section that already has content is left alone, so a re-run never
 * overwrites someone's edit. Acts as the system, so the governance hooks run, and the change is saved as a draft
 * (governance requires that for published records); no secret is read or printed.
 */
import type { Payload } from 'payload'

import { assertLocalDatabase } from '../../../scripts/import/writer'

import { departmentPageContent, programmePageContent } from '../src/collections/academics/profileToCms'
import { officePageContent } from '../src/collections/officeProfileToCms'
import { departmentProfiles, disciplineProfiles } from '../src/site/academics/profiles'
import { OFFICE_PROFILES, PAGE_PROFILES } from '../src/site/offices/profiles'

type Row = Record<string, unknown>
const CONTEXT = { disableRevalidate: true }

/** A group (the head card) always reads back as an object, so it counts as filled only when one of its parts is. */
const filled = (v: unknown): boolean =>
  Array.isArray(v)
    ? v.length > 0
    : typeof v === 'string'
      ? v.trim().length > 0
      : v !== null && typeof v === 'object'
        ? Object.values(v as Row).some(filled)
        : v != null

/** Only the sections the record has not got yet. */
export function missingSections(current: Row | null | undefined, wanted: Row): Row {
  const out: Row = {}
  for (const [key, value] of Object.entries(wanted)) if (!filled(current?.[key])) out[key] = value
  return out
}

export type PageContentOptions = {
  /** One department slug (and its programmes), or all profiles. */
  only?: string
  /** Walk each change through review, approved and published as this user; otherwise leave drafts. */
  publishAs?: Row
}

/**
 * Fills the page content of every department and programme that has a code profile and a record.
 * The caller decides whether the target is allowed (the CLI below and `seed:preview` both check it first).
 */
export async function applyPageContent(
  payload: Payload,
  { only, publishAs }: PageContentOptions = {},
): Promise<Record<string, string>> {
  const report: Record<string, string> = {}

  const apply = async (collection: 'departments' | 'programmes', slug: string, wanted: Row) => {
    // Read the latest draft, because that is where this script (and an editor) saves: reading the saved record
    // instead would not see a previous run's sections and would fill them again over an editor's changes.
    const look = (draft: boolean) =>
      payload.find({
        collection,
        where: { slug: { equals: slug } },
        limit: 1,
        depth: 0,
        draft,
        locale: 'en',
        overrideAccess: true,
      })
    const found = await look(true)
    const doc = (found.docs[0] ?? (await look(false)).docs[0]) as unknown as
      | (Row & { id: number | string })
      | undefined
    if (!doc) {
      report[`${collection}/${slug}`] = 'no record'
      return
    }
    const add = missingSections(doc.pageContent as Row | undefined, wanted)
    const keys = Object.keys(add)
    if (keys.length === 0) {
      report[`${collection}/${slug}`] = 'already filled'
      return
    }
    await payload.update({
      collection,
      id: doc.id,
      data: { pageContent: { ...((doc.pageContent as Row) ?? {}), ...add } } as never,
      locale: 'en',
      draft: true,
      context: CONTEXT,
      overrideAccess: true,
    })
    if (publishAs) {
      // The workflow has no shortcut: in review, approved, then published.
      for (const governance of [{ status: 'in_review' }, { status: 'approved', verificationStatus: 'verified' }, {}]) {
        await payload.update({
          collection,
          id: doc.id,
          draft: governance.status !== undefined || undefined,
          data: (Object.keys(governance).length ? { governance } : { _status: 'published', governance: {} }) as never,
          locale: 'en',
          context: CONTEXT,
          user: { ...publishAs, collection: 'users' } as never,
          overrideAccess: false,
        })
      }
    }
    report[`${collection}/${slug}`] = `${publishAs ? 'published' : 'draft'}: filled ${keys.join(', ')}`
  }

  for (const p of departmentProfiles.filter((d) => !only || d.slug === only)) {
    // A coordinator's programmes are stored as record ids, so read the ids of this department's programmes first.
    const progs = await payload.find({ collection: 'programmes', where: { 'department.slug': { equals: p.slug } }, limit: 200, depth: 0, pagination: false, overrideAccess: true })
    const ids = new Map((progs.docs as unknown as { id: number | string; slug?: string }[]).flatMap((d) => (d.slug ? [[d.slug, d.id] as const] : [])))
    await apply('departments', p.slug, departmentPageContent(p, ids))
  }
  for (const p of disciplineProfiles.filter((d) => !only || d.department === only))
    await apply('programmes', p.slug, programmePageContent(p))
  return report
}

async function main(): Promise<void> {
  assertLocalDatabase(process.env.DATABASE_URL)
  const args = process.argv.slice(2)
  const publish = args.includes('--publish')
  const only = args.find((a) => !a.startsWith('--'))
  const { getPayload } = await import('payload')
  const payload = await getPayload({ config: await (await import('../src/payload.config')).default })
  const admin = publish
    ? ((
        await payload.find({
          collection: 'users',
          where: { role: { equals: 'platformAdmin' } },
          limit: 1,
          depth: 0,
          overrideAccess: true,
        })
      ).docs[0] as unknown as Row | undefined)
    : undefined
  if (publish && !admin) throw new Error('--publish needs a platformAdmin user in this database')
  console.log(JSON.stringify(await applyPageContent(payload, { only, publishAs: admin }), null, 1))
}

if (process.argv[1]?.endsWith('seed-page-content.ts')) {
  main().then(
    () => process.exit(0),
    (e) => {
      console.error(e instanceof Error ? e.message : e)
      process.exit(1)
    },
  )
}

/**
 * Fills every office and service page that has a code profile and a record (slices 3bi and 3bk): the record's text,
 * hours, phones and e-mails, and each section of `pageContent`, only where still empty, as drafts. A section the
 * record does not take (a value over a limit, say) is reported by name and the others still go in.
 */
export async function applyOfficeContent(payload: Payload, { only }: { only?: string } = {}): Promise<Record<string, string>> {
  const report: Record<string, string> = {}
  for (const p of [...OFFICE_PROFILES, ...PAGE_PROFILES].filter((o) => !only || o.slug === only)) {
    const key = `offices/${p.slug}`
    try {
      const look = (draft: boolean) =>
        payload.find({ collection: 'offices', where: { slug: { equals: p.slug } }, limit: 1, depth: 0, draft, locale: 'en', overrideAccess: true })
      const doc = ((await look(true)).docs[0] ?? (await look(false)).docs[0]) as unknown as (Row & { id: number | string }) | undefined
      if (!doc) {
        report[key] = 'no record'
        continue
      }
      const wanted = officePageContent(p)
      const { pageContent: wantedGroup, ...top } = wanted as { pageContent?: Row } & Row
      const topAdd = missingSections(doc, top)
      const groupAdd = missingSections(doc.pageContent as Row | undefined, wantedGroup ?? {})
      const names = [...Object.keys(topAdd), ...Object.keys(groupAdd).map((k) => `pageContent.${k}`)]
      if (names.length === 0) {
        report[key] = 'already filled'
        continue
      }
      const save = (data: Row) =>
        payload.update({ collection: 'offices', id: doc.id, data: data as never, locale: 'en', draft: true, context: CONTEXT, overrideAccess: true })
      const existingGroup = (doc.pageContent as Row | undefined) ?? {}
      try {
        await save({ ...topAdd, ...(Object.keys(groupAdd).length ? { pageContent: { ...existingGroup, ...groupAdd } } : {}) })
        report[key] = `draft: filled ${names.join(', ')}`
      } catch {
        // One value the record refuses must not keep the others out: put the parts in one at a time and say which failed.
        const done: string[] = []
        const failed: string[] = []
        let group = existingGroup
        for (const [k, v] of Object.entries(topAdd)) {
          try {
            await save({ [k]: v })
            done.push(k)
          } catch (e) {
            failed.push(`${k} (${e instanceof Error ? e.message.slice(0, 80) : 'error'})`)
          }
        }
        for (const [k, v] of Object.entries(groupAdd)) {
          try {
            await save({ pageContent: { ...group, [k]: v } })
            group = { ...group, [k]: v }
            done.push(`pageContent.${k}`)
          } catch (e) {
            failed.push(`pageContent.${k} (${e instanceof Error ? e.message.slice(0, 80) : 'error'})`)
          }
        }
        report[key] = `${failed.length ? 'failed' : 'draft'}: filled ${done.join(', ') || 'nothing'}${failed.length ? `; refused ${failed.join('; ')}` : ''}`
      }
    } catch (error) {
      report[key] = `failed: ${error instanceof Error ? error.message.slice(0, 120) : 'error'}`
    }
  }
  return report
}
