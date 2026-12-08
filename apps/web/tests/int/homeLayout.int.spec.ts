// @vitest-environment node
/**
 * The home page layout in the CMS (ADR-0040): a saved list of bands reads back in order, a built-in band cannot be listed twice,
 * only staff can save it, and a picture with blocked rights is not drawn. Real Postgres, access enforced.
 */
import { randomBytes } from 'node:crypto'

import type { Payload } from 'payload'
import sharp from 'sharp'
import { beforeAll, describe, expect, it, vi } from 'vitest'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn(), unstable_cache: (fn: unknown) => fn }))

import { toHomeLayout } from '../../src/site/home/homeLayout'
import { as, getTestPayload, makeUser, refusal, system } from '../helpers/governance'

let payload: Payload
const SLUG = 'home-content' as const

const save = (who: Record<string, unknown>, bands: unknown[]) =>
  payload.updateGlobal({ slug: SLUG, data: { layout: { bands } } as never, draft: true, ...who })
const read = async () => toHomeLayout((await payload.findGlobal({ slug: SLUG, draft: true, depth: 1, overrideAccess: true })) as never)

const picture = async (extra: Record<string, unknown>) => {
  const data = await sharp(randomBytes(40 * 30 * 3), { raw: { width: 40, height: 30, channels: 3 } }).png().toBuffer()
  return (await payload.create({ collection: 'media', data: extra as never, file: { data, mimetype: 'image/png', name: `hl-${Date.now()}-${Math.random()}.png`, size: data.length }, ...system })) as unknown as { id: number }
}

beforeAll(async () => {
  payload = await getTestPayload()
})

describe('the home page layout in the CMS', () => {
  it('reads back in the order saved, with custom bands among the built-in ones', async () => {
    const admin = as(await makeUser(payload, 'platformAdmin', ['Registrar']))
    await save(admin, [
      { blockType: 'builtIn', band: 'alumni' },
      { blockType: 'textBand', heading: 'Open day', body: 'Come and see.', buttonLabel: 'Register', buttonHref: '/events', tone: 'green' },
      { blockType: 'builtIn', band: 'leadership' },
      { blockType: 'cardsBand', heading: 'Why Swat', cards: [{ title: 'Valley', text: 'In the valley.' }, { title: 'Research', text: 'Real research.', href: '/research' }] },
    ])
    const out = (await read())!
    expect(out.map((b) => (b.kind === 'builtIn' ? b.band : b.kind))).toEqual(['alumni', 'text', 'leadership', 'cards'])
    expect(out[1]).toMatchObject({ heading: 'Open day', tone: 'green', button: { href: '/events' } })
    const cards = out[3] as Extract<(typeof out)[number], { kind: 'cards' }>
    expect(cards.cards.map((c) => c.title)).toEqual(['Valley', 'Research'])
  })

  it('lets a site manager save it and refuses the roles that cannot edit the home page', async () => {
    const manager = as(await makeUser(payload, 'siteManager', ['Registrar']))
    await save(manager, [{ blockType: 'builtIn', band: 'news' }])
    expect((await read())!.map((b) => (b.kind === 'builtIn' ? b.band : b.kind))).toEqual(['news'])
    for (const role of ['contributor', 'auditor'] as const) {
      const who = as(await makeUser(payload, role, ['Registrar']))
      expect(await refusal(() => save(who, [{ blockType: 'builtIn', band: 'portals' }]))).not.toBeNull()
    }
    expect((await read())!.map((b) => (b.kind === 'builtIn' ? b.band : b.kind))).toEqual(['news'])
  })

  it('draws a picture band only when the picture rights allow it', async () => {
    const admin = as(await makeUser(payload, 'platformAdmin', ['Registrar']))
    const ok = await picture({ alt: 'The main building', rightsStatus: 'licensed' })
    const blocked = await picture({ alt: 'Unknown rights', rightsStatus: 'unknown' })
    await save(admin, [
      { blockType: 'pictureBand', heading: 'Campus', picture: ok.id, caption: 'Morning' },
      { blockType: 'pictureBand', heading: 'Blocked', picture: blocked.id },
      { blockType: 'builtIn', band: 'news' },
    ])
    const out = (await read())!
    expect(out.map((b) => b.kind)).toEqual(['picture', 'builtIn'])
    expect(out[0]).toMatchObject({ alt: 'The main building', caption: 'Morning' })
  })

  it('an empty list keeps today\'s page', async () => {
    const admin = as(await makeUser(payload, 'platformAdmin', ['Registrar']))
    await save(admin, [])
    expect(await read()).toBeNull()
  })
})
