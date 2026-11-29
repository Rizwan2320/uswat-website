import type { CollectionBeforeChangeHook } from 'payload'

import { officesForProgrammes } from '../../governance/accounts'
import { normalizeOffice } from '../../governance/roles'

type Loose = Record<string, unknown>

const idOf = (v: unknown): string | number | null => {
  if (typeof v === 'string' || typeof v === 'number') return v
  if (typeof v === 'object' && v !== null && 'id' in v) return idOf((v as Loose).id)
  return null
}

/**
 * A coordinator's office follows their programme (slice 3av). An Editor who looks after programmes gets the
 * office of each programme's department added on save, so the account always sits in its head's team list
 * (the head sees people by office) and cannot point at a different department than its page. Nothing is ever
 * taken away, and anything that is not a coordinator, or a programme that cannot be read, is left alone.
 * It runs after the checks in the Users hook, so a head's limits have already been applied.
 */
export const coordinatorOfficeFromProgrammes: CollectionBeforeChangeHook = async ({
  data,
  originalDoc,
  req,
}) => {
  const role = data.role ?? originalDoc?.role
  if (role !== 'editor') return data
  const raw = data.programmes ?? originalDoc?.programmes
  const ids = Array.isArray(raw)
    ? [...new Set(raw.map(idOf).filter((x): x is string | number => x !== null))]
    : []
  if (ids.length === 0) return data
  try {
    const res = await req.payload.find({
      collection: 'programmes',
      where: { id: { in: ids } },
      depth: 0,
      draft: true,
      limit: ids.length,
      pagination: false,
      overrideAccess: true,
      select: { governance: true },
      req,
    })
    const wanted = officesForProgrammes(
      res.docs.map((d) => ({
        office: String((d as { governance?: { ownerOffice?: unknown } }).governance?.ownerOffice ?? ''),
      })),
    )
    const current = Array.isArray(data.offices ?? originalDoc?.offices)
      ? ((data.offices ?? originalDoc?.offices) as unknown[]).map(normalizeOffice).filter(Boolean)
      : []
    const next = [...new Set([...current, ...wanted])]
    if (next.length === current.length) return data
    return { ...data, offices: next }
  } catch (e) {
    req.payload.logger.warn({ err: e }, 'could not fill a coordinator office from the programme')
    return data
  }
}
