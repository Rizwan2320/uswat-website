import type { Payload } from 'payload'

import type { PersonAnswer } from './personLookup'

/** The site's side of the lookup: does a published People page have this address, and what is its department called (English), and what is that department's slug? Nothing else leaves. */
export async function personDepartment(payload: Payload, slug: string): Promise<PersonAnswer> {
  const found = await payload.find({ collection: 'people', where: { slug: { equals: slug } }, limit: 1, pagination: false, draft: false, depth: 1, locale: 'en', overrideAccess: true })
  const doc = found.docs[0] as unknown as { department?: unknown } | undefined
  if (!doc) return { found: false, department: null }
  const d = doc.department
  const name = d && typeof d === 'object' && typeof (d as { name?: unknown }).name === 'string' ? ((d as { name: string }).name.trim() || null) : null
  const deptSlug = d && typeof d === 'object' && typeof (d as { slug?: unknown }).slug === 'string' ? ((d as { slug: string }).slug.trim() || null) : null
  return { found: true, department: name, departmentKey: deptSlug }
}
