// @vitest-environment node
/* eslint-disable @typescript-eslint/no-explicit-any -- stored shapes are read loosely and checked by the assertions */
/**
 * Slice 3bp: department, programme and office pages take the same five colours as the home page
 * (docs/briefs/p3bp-page-colours.md). Real Postgres. What is stored is what the page reads.
 */
import type { Payload } from 'payload'
import { beforeAll, describe, expect, it, vi } from 'vitest'

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
  unstable_cache: (fn: unknown) => fn,
}))

import type { User } from '../../src/payload-types'
import { pageColourStyle, coloursOf } from '../../src/site/PageColours'
import { as, getTestPayload, makeUser, uniq } from '../helpers/governance'

let payload: Payload
let admin: User
const gov = { ownerOffice: 'Registrar', source: 'https://example.test/source' }
const CHOSEN = { green: '#1d4ed8', yellow: '#f59e0b', maroon: '#7f1d1d', background: '#f0f9ff', card: '#e0f2fe' }

beforeAll(async () => {
  payload = await getTestPayload()
  admin = await makeUser(payload, 'platformAdmin')
}, 60_000)

type Slug = 'departments' | 'programmes' | 'offices'

async function make(collection: Slug, colours?: Record<string, string>) {
  let extra: Record<string, unknown> = {}
  if (collection === 'programmes') {
    const dept = (await payload.create({
      collection: 'departments',
      draft: true,
      data: { name: uniq('dept'), governance: gov } as never,
      ...as(admin),
    })) as { id: number }
    extra = { department: dept.id }
  }
  return (await payload.create({
    collection,
    draft: true,
    data: { name: uniq(collection), governance: gov, ...extra, ...(colours ? { pageContent: { colours } } : {}) } as never,
    ...as(admin),
  })) as { id: number }
}

const read = (collection: Slug, id: number) =>
  payload.findByID({ collection, id, draft: true, depth: 0, overrideAccess: true }) as unknown as Promise<Record<string, any>>

describe.each<Slug>(['departments', 'programmes', 'offices'])('%s: page colours', (collection) => {
  it('stores the five colours and reads them back', async () => {
    const r = await make(collection, CHOSEN)
    const doc = await read(collection, r.id)
    expect(doc.pageContent.colours).toMatchObject(CHOSEN)
    expect(coloursOf(doc)).toMatchObject(CHOSEN)
  })

  it('keeps them in saved versions', async () => {
    const r = await make(collection, CHOSEN)
    const v = (await payload.findVersions({ collection, where: { parent: { equals: r.id } }, depth: 0, overrideAccess: true })) as unknown as {
      docs: { version: { pageContent?: { colours?: Record<string, string> } } }[]
    }
    expect(v.docs[0].version.pageContent?.colours).toMatchObject(CHOSEN)
  })

  it('checks every colour as a hex code when the page is published (a draft is not validated by Payload)', () => {
    const find = (fields: any[], path: string[]): any => {
      const [head, ...rest] = path
      const f = fields.find((x) => x.name === head)
      return rest.length ? find(f.fields, rest) : f
    }
    for (const name of ['green', 'yellow', 'maroon', 'background', 'card']) {
      const f = find(payload.collections[collection].config.fields as any[], ['pageContent', 'colours', name])
      expect(f.validate('#1d4ed8'), name).toBe(true)
      expect(f.validate(''), name).toBe(true)
      expect(f.validate('red'), name).toMatch(/colour code/i)
      expect(f.validate('#12345'), name).toMatch(/colour code/i)
    }
  })

  it('a bad value that reached a draft never reaches the page', async () => {
    const r = await make(collection, { green: 'red', card: 'url(x)' })
    expect(pageColourStyle(coloursOf(await read(collection, r.id)))).toBeNull()
  })

  it('a page with no colour chosen has no style at all', async () => {
    const r = await make(collection)
    expect(pageColourStyle(coloursOf(await read(collection, r.id)))).toBeNull()
  })

  it('a colour that is cleared goes back to the standard one', async () => {
    const r = await make(collection, CHOSEN)
    await payload.update({
      collection,
      id: r.id,
      draft: true,
      data: { pageContent: { colours: { green: '', yellow: '', maroon: '', background: '', card: '' } } } as never,
      ...as(admin),
    })
    expect(pageColourStyle(coloursOf(await read(collection, r.id)))).toBeNull()
  })
})
