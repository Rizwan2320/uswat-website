// @vitest-environment node
/** Wider site search on a real database: people, departments, programmes, offices, and ended records. Sample records only. */
import type { Payload } from 'payload'
import { beforeAll, describe, expect, it, vi } from 'vitest'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn(), unstable_cache: (fn: unknown) => fn }))

import { searchSite } from '../../src/site/search/queries'
import { as, getTestPayload, makeUser, uniq } from '../helpers/governance'

let payload: Payload
let admin: Awaited<ReturnType<typeof makeUser>>
let closer: Awaited<ReturnType<typeof makeUser>>
const tag = uniq('wide').replace(/[^a-z0-9]/gi, '').toLowerCase()
const DAY = 86_400_000
const iso = (t: number) => new Date(t).toISOString()

const gov = (name: string, extra: Record<string, unknown> = {}) => ({ ownerOffice: 'Registrar', source: `https://${tag}.invalid/${name}`, ...extra })
async function publish(collection: string, id: number) {
  const step = (data: Record<string, unknown>, who = admin) => payload.update({ collection: collection as never, id, draft: true, data: data as never, ...as(who) })
  await step({ governance: { status: 'in_review' } })
  await step({ governance: { status: 'approved', verificationStatus: 'verified', reviewDueAt: '2027-12-31T00:00:00.000Z' } }, closer)
  await payload.update({ collection: collection as never, id, data: { _status: 'published' } as never, ...as(closer) })
}
const mk = async (collection: string, data: Record<string, unknown>, published = true, g: Record<string, unknown> = {}) => {
  const name = String(data.name ?? data.title).replaceAll(' ', '-')
  const doc = (await payload.create({ collection: collection as never, draft: true, data: { generateSlug: false, ...data, governance: gov(name, g) } as never, ...as(admin) })) as unknown as { id: number }
  if (published) await publish(collection, doc.id)
  return doc
}

beforeAll(async () => {
  payload = await getTestPayload()
  admin = await makeUser(payload, 'platformAdmin')
  closer = await makeUser(payload, 'platformAdmin')
  const dept = await mk('departments', { name: `${tag} Physics Department`, slug: `${tag}-physics`, summary: 'Sample summary about matter' })
  await mk('departments', { name: `${tag} Draft Department`, slug: `${tag}-draft-dept` }, false)
  await mk('programmes', { name: `${tag} BS Physics`, slug: `${tag}-bs-physics`, department: dept.id, level: 'BS', duration: '4 years' })
  await mk('programmes', { name: `${tag} Draft Programme`, slug: `${tag}-draft-prog`, department: dept.id }, false)
  await mk('people', { name: `${tag} Ayesha`, slug: `${tag}-ayesha`, department: dept.id, designation: 'Professor', email: `a@${tag}.invalid`, visibility: { email: 'hidden', photo: 'hidden' } })
  await mk('people', { name: `${tag} Former Person`, slug: `${tag}-former`, department: dept.id, facultyStatus: 'former' })
  await mk('people', { name: `${tag} Draft Person`, slug: `${tag}-draft-person`, department: dept.id }, false)
  const now = Date.now()
  await mk('jobs', { title: `${tag} analyst open`, slug: `${tag}-analyst-open` }, true, { expireAt: iso(now + 10 * DAY) })
  await mk('jobs', { title: `${tag} analyst closed`, slug: `${tag}-analyst-closed` }, true, { expireAt: iso(now - 30 * DAY) })
}, 180_000)

const titles = (f: Awaited<ReturnType<typeof searchSite>>) => f.hits.map((h) => h.title)

describe('people, departments and programmes', () => {
  it('finds a current published person, with only name, designation and department', async () => {
    const f = await searchSite({ q: `${tag} Ayesha`, page: 1 })
    const hit = f.hits.find((h) => h.title === `${tag} Ayesha`)
    expect(hit).toMatchObject({ type: 'Person', href: `/people/${tag}-ayesha`, description: `Professor · ${tag} Physics Department` })
    expect(JSON.stringify(f.hits)).not.toContain(`a@${tag}.invalid`)
  })
  it('does not find a former person or a draft person', async () => {
    const f = await searchSite({ q: tag, page: 1, type: 'people' })
    expect(titles(f)).toEqual([`${tag} Ayesha`])
  })
  it('finds a department and a programme, and no draft of either', async () => {
    const f = await searchSite({ q: `${tag} physics`, page: 1, type: 'academics' })
    expect(f.hits.map((h) => [h.type, h.href])).toEqual(
      expect.arrayContaining([
        ['Department', `/academics/departments/${tag}-physics`],
        ['Programme', `/academics/programmes/${tag}-bs-physics`],
      ]),
    )
    expect((await searchSite({ q: `${tag} draft`, page: 1, type: 'academics' })).total).toBe(0)
  })
  it('counts each new filter for the query', async () => {
    const f = await searchSite({ q: tag, page: 1 })
    expect(f.counts).toMatchObject({ people: 1, academics: 2, jobs: 2 })
  })
})

describe('offices and built-in pages', () => {
  it('finds an office page by name', async () => {
    const f = await searchSite({ q: 'financial aid', page: 1, type: 'offices' })
    expect(f.hits.map((h) => h.href)).toContain('/administration/university-advancement-financial-aid-office')
  })
  it('finds a built-in page such as Downloads under Pages', async () => {
    const f = await searchSite({ q: 'forms rules policies manuals', page: 1, type: 'pages' })
    expect(f.hits.map((h) => h.href)).toContain('/downloads')
  })
})

describe('ended records', () => {
  it('keeps a closed job in the results, labels it Closed and puts the open one first', async () => {
    const f = await searchSite({ q: `${tag} analyst`, page: 1, type: 'jobs' })
    expect(f.hits.map((h) => [h.title, h.ended])).toEqual([
      [`${tag} analyst open`, null],
      [`${tag} analyst closed`, 'Closed'],
    ])
  })
})
