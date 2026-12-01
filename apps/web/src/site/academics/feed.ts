import configPromise from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload, type Payload, type Where } from 'payload'

import { currentWhere } from '@/governance/lifecycle'

import { LISTING_REVALIDATE_SECONDS, TYPES, type ArticleType } from '../articles/config'
import { selectFor, sortFor, toItem, type Doc, type ListItem } from '../articles/where'

/**
 * What a department or programme shows under "News, events and notices": the current published records that are
 * tagged with a tag of the same slug as the department (for DCST the tag `dcst`), or linked to the department or the
 * programme in the CMS (slice 3au; a head or coordinator gets the link filled in). A programme page passes its own id
 * and its department's, so it shows its own items and the department's whole-department ones. Reads are made without a user, so only published records come back.
 * Any failure gives empty lists.
 */
export const FEED_TYPES = ['news', 'events', 'notices'] as const satisfies readonly ArticleType[]
export const FEED_ITEMS = 3

export type DepartmentFeed = Record<(typeof FEED_TYPES)[number], ListItem[]>
export const emptyFeed = (): DepartmentFeed => ({ news: [], events: [], notices: [] })

export type FeedLinks = { departmentId?: string | number | null; programmeId?: string | number | null }

/** The read itself, given a Payload instance (the integration test calls this one). */
export async function readFeed(
  payload: Payload,
  tagSlug: string,
  links: FeedLinks = {},
): Promise<DepartmentFeed> {
  const out = emptyFeed()
  try {
    const tag = tagSlug
      ? await payload.find({
          collection: 'article-tags',
          draft: false,
          overrideAccess: false,
          depth: 0,
          limit: 1,
          pagination: false,
          where: { slug: { equals: tagSlug } },
        })
      : { docs: [] as { id: string | number }[] }
    const tagId = tag.docs[0]?.id
    const match: Where[] = [
      ...(tagId !== undefined ? [{ tags: { in: [tagId] } }] : []),
      // A programme page shows the department's items only when they are for the whole department, not for another programme.
      ...(links.departmentId != null
        ? [
            links.programmeId != null
              ? { and: [{ department: { equals: links.departmentId } }, { programme: { exists: false } }] }
              : { department: { equals: links.departmentId } },
          ]
        : []),
      ...(links.programmeId != null ? [{ programme: { equals: links.programmeId } }] : []),
    ]
    if (match.length === 0) return out
    const now = new Date()
    await Promise.all(
      FEED_TYPES.map(async (type) => {
        const cfg = TYPES[type]
        const res = await payload.find({
          collection: cfg.collection,
          draft: false,
          overrideAccess: false,
          depth: 0,
          limit: FEED_ITEMS,
          pagination: false,
          sort: sortFor(cfg, 'current'),
          where: { and: [currentWhere(now, cfg.current), { or: match }] },
          select: selectFor(cfg),
        })
        out[type] = (res.docs as unknown as Doc[]).map((d) => toItem(cfg, d, now))
      }),
    )
  } catch {
    return emptyFeed()
  }
  return out
}

const feedUncached = async (tagSlug: string, departmentId: string | number | null, programmeId: string | number | null) =>
  readFeed(await getPayload({ config: configPromise }), tagSlug, { departmentId, programmeId })

export const departmentFeed = (tagSlug: string, links: FeedLinks = {}): Promise<DepartmentFeed> => {
  const departmentId = links.departmentId ?? null
  const programmeId = links.programmeId ?? null
  return tagSlug || departmentId !== null || programmeId !== null
    ? unstable_cache(feedUncached, ['academics', 'feed', tagSlug, `d${departmentId ?? ''}`, `p${programmeId ?? ''}`], {
        revalidate: LISTING_REVALIDATE_SECONDS,
        tags: FEED_TYPES.map((t) => `list:${t}`),
      })(tagSlug, departmentId, programmeId)
    : Promise.resolve(emptyFeed())
}
