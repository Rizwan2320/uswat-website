/**
 * The board behind the head's and the coordinator's dashboards (slice 3am, changed in 3as): a head of
 * department has their department page and nothing else; a programme coordinator has their own
 * programme page(s). A programme's changes reach the head only as an item in their review tray.
 * Read with the person's own access, so nobody sees a page they could not open.
 */

import type { Payload, Where } from 'payload'

import { departmentHref, programmeHref } from '../site/organisation/shape'

import { pageKeysOf } from './assignedPages'
import { describeLayout, describeParts, type PartStatus } from './pageSections'
import { actorFromUser } from './roles'

export type BoardStage = 'draft' | 'in_review' | 'approved' | 'published' | 'archived'

export interface BoardItem {
  collection: 'departments' | 'programmes'
  id: string | number
  name: string
  stage: BoardStage
  verified: boolean
  /** The head's reason, set when they sent it back; cleared when it is sent again. */
  sentBackNote: string | null
  updatedAt: string | null
  href: string
  /** The department a programme belongs to (empty for a department page itself). */
  departmentName: string
  /** The public address, only while the page is live. */
  liveHref: string | null
  /** The parts of the page this person controls, and which are filled. */
  parts: PartStatus[]
  /** The order of the sections (ADR-0041): where to change it, and how it reads now. */
  layoutHref: string
  layoutNote: string
}

type UserLike = { id: string | number; role?: unknown; collection?: string }

const text = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null)
const STAGES: readonly string[] = ['draft', 'in_review', 'approved', 'published', 'archived']

export const hasBoard = (user: UserLike): boolean => {
  const actor = actorFromUser(user)
  if (actor.kind !== 'user') return false
  return (
    actor.role === 'approver' || (actor.role === 'editor' && (actor.programmes?.length ?? 0) > 0)
  )
}

/**
 * Which pages a person looks after: a head's department page (the departments owned by one of their
 * offices) or a coordinator's own programme pages. Published pages are public, so access alone would
 * list every department's; this keeps to what the person runs.
 */
function scopeOf(payload: Payload, user: UserLike) {
  const adminRoute = payload.config.routes?.admin ?? '/admin'
  const as = { user: { ...user, collection: 'users' } as never, overrideAccess: false }
  const actor = actorFromUser(user)
  const isHead = actor.kind === 'user' && actor.role === 'approver'
  const collection: 'departments' | 'programmes' = isHead ? 'departments' : 'programmes'
  const where: Where =
    actor.kind !== 'user'
      ? { id: { in: [-1] } }
      : isHead
        ? { 'governance.ownerOffice': { in: actor.offices.length > 0 ? actor.offices : ['-'] } }
        : { id: { in: (actor.programmes ?? []).map(String) } }
  return { adminRoute, as, collection, where }
}

export async function loadBoard(payload: Payload, user: UserLike): Promise<BoardItem[]> {
  if (!hasBoard(user)) return []
  const { adminRoute, as, collection, where } = scopeOf(payload, user)
  try {
    const res = await payload.find({
      collection,
      where,
      draft: true,
      depth: 0,
      limit: 100,
      pagination: false,
      sort: 'name',
      ...as,
    })
    // A programme says which department it is in (slice 3av). Names only, so a draft department is fine to read.
    const deptName = new Map<string, string>()
    if (collection === 'programmes') {
      const ids = [
        ...new Set(
          res.docs
            .map((d) => (d as unknown as { department?: unknown }).department)
            .map((v) => (typeof v === 'object' && v !== null ? (v as { id?: unknown }).id : v))
            .filter((v): v is string | number => typeof v === 'string' || typeof v === 'number'),
        ),
      ]
      if (ids.length > 0) {
        try {
          const found = await payload.find({
            collection: 'departments',
            where: { id: { in: ids } },
            draft: true,
            depth: 0,
            limit: ids.length,
            pagination: false,
            select: { name: true },
            overrideAccess: true,
          })
          for (const d of found.docs as unknown as { id: string | number; name?: unknown }[])
            deptName.set(String(d.id), text(d.name) ?? '')
        } catch {
          /* the heading just leaves the department out */
        }
      }
    }
    return res.docs.map((d) => {
      const doc = d as unknown as Record<string, unknown> & {
        id: string | number
        department?: unknown
        governance?: Record<string, unknown>
      }
      const depId =
        typeof doc.department === 'object' && doc.department !== null
          ? (doc.department as { id?: unknown }).id
          : doc.department
      const stage = String(doc.governance?.status ?? 'draft')
      return {
        collection,
        id: doc.id,
        name: text(doc.name) ?? `Untitled (#${doc.id})`,
        stage: (STAGES.includes(stage) ? stage : 'draft') as BoardStage,
        verified: doc.governance?.verificationStatus === 'verified',
        sentBackNote: text(doc.governance?.reviewNote),
        updatedAt: text(doc.updatedAt),
        href: `${adminRoute}/collections/${collection}/${doc.id}`,
        departmentName: deptName.get(String(depId)) ?? '',
        liveHref:
          stage === 'published' && text(doc.slug)
            ? collection === 'departments'
              ? departmentHref(text(doc.slug)!)
              : programmeHref(text(doc.slug)!)
            : null,
        parts: describeParts(collection, doc),
        layoutHref: `${adminRoute}/collections/${collection}/${doc.id}#field-layout`,
        layoutNote: describeLayout(doc).text,
      }
    })
  } catch (e) {
    payload.logger.error({ err: e, collection }, 'role board query failed')
    return []
  }
}

/** One link in the left menu to a page the person runs (slice 3as). */
export interface PageLink {
  collection: string
  id: string | number
  name: string
  href: string
}

/**
 * Just the names and addresses, for the left menu, which draws on every admin screen: the same
 * scope as `loadBoard` without the parts and the live address.
 */
export async function loadPageLinks(payload: Payload, user: UserLike): Promise<PageLink[]> {
  if (!hasBoard(user)) return []
  const { adminRoute, as, collection, where } = scopeOf(payload, user)
  try {
    const res = await payload.find({
      collection,
      where,
      draft: true,
      depth: 0,
      limit: 100,
      pagination: false,
      sort: 'name',
      select: { name: true },
      ...as,
    })
    return res.docs.map((d) => {
      const doc = d as unknown as { id: string | number; name?: unknown }
      return {
        collection,
        id: doc.id,
        name: text(doc.name) ?? `Untitled (#${doc.id})`,
        href: `${adminRoute}/collections/${collection}/${doc.id}`,
      }
    })
  } catch (e) {
    payload.logger.error({ err: e, collection }, 'page links query failed')
    return []
  }
}

/**
 * A contributor's menu link block (slice 3bn): the pages a platform admin or a head gave them, read with their own
 * access, so a page they cannot open is not listed. At most 25, named as the page is named (a name or a title).
 */
export async function loadAssignedPageLinks(
  payload: Payload,
  user: UserLike & { pages?: unknown },
): Promise<PageLink[]> {
  if (deskFor(user as never) !== 'contributor') return []
  const adminRoute = payload.config.routes?.admin ?? '/admin'
  const links: PageLink[] = []
  for (const key of pageKeysOf(user.pages).slice(0, 25)) {
    const [collection, id] = key.split(':') as [string, string]
    try {
      const doc = (await payload.findByID({
        collection: collection as 'pages',
        id,
        depth: 0,
        draft: true,
        user: { ...user, collection: 'users' } as never,
        overrideAccess: false,
      })) as unknown as { name?: unknown; title?: unknown }
      links.push({
        collection,
        id,
        name: text(doc.name) ?? text(doc.title) ?? `Untitled (#${id})`,
        href: `${adminRoute}/collections/${collection}/${id}`,
      })
    } catch {
      // Not readable by this person (removed, or out of their access): not listed.
    }
  }
  return links.sort((a, b) => a.name.localeCompare(b.name))
}

/** Which dashboard a person gets. They differ in layout, not only in what they list. */
export type Desk = 'control' | 'readonly' | 'head' | 'coordinator' | 'desk' | 'contributor'

export function deskFor(user: { id: string | number; role?: unknown; programmes?: unknown }): Desk {
  const actor = actorFromUser(user as never)
  if (actor.kind !== 'user') return 'readonly'
  switch (actor.role) {
    case 'platformAdmin':
    case 'siteManager':
      return 'control'
    case 'auditor':
      return 'readonly'
    case 'approver':
      return 'head'
    case 'editor':
      return (actor.programmes?.length ?? 0) > 0 ? 'coordinator' : 'desk'
    default:
      return 'contributor'
  }
}
