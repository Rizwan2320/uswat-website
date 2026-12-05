/* Pure helpers for the department and programme pages (T3, T4). Nothing here opens the CMS, so unit tests can use it. */

import { programmeDisplayName } from '../academics/programmeName'
import { profileForDiscipline } from '../academics/profiles'
import type { Art } from '../academics/types'

export const DEPARTMENTS_PATH = '/academics/departments'
export const PROGRAMMES_PATH = '/academics/programmes'
export const OFFICES_PATH = '/administration'
export const CAMPUSES_PATH = '/campuses'
export const ACADEMICS_PATH = '/academics'
export const LIST_REVALIDATE_SECONDS = 300

export type Doc = Record<string, unknown> & { id: number | string }
export const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null)
export const rel = (v: unknown): Doc | null => (v && typeof v === 'object' ? (v as Doc) : null)

/** A Media record as a picture. A picture with no address or no size (an id that was not loaded, a file that is gone) is not used: the page keeps its own. */
export function pictureOf(v: unknown): Art | null {
  const m = rel(v)
  if (!m) return null
  const src = str(m.url)
  const width = typeof m.width === 'number' ? m.width : null
  const height = typeof m.height === 'number' ? m.height : null
  if (!src || !width || !height) return null
  return { src, alt: str(m.alt) ?? '', width, height }
}

/** Records made by `pnpm seed:sample` (and any other invented data) carry a source on this host. */
export const SAMPLE_HOST = 'sample.invalid'
export function isSample(doc: Doc): boolean {
  const source = str((doc.governance as { source?: unknown } | null | undefined)?.source)
  if (!source) return false
  try {
    return new URL(source).hostname === SAMPLE_HOST
  } catch {
    return false
  }
}

/** A text area from the CMS as paragraphs: blank lines separate them, single line breaks stay inside one. */
export function paragraphs(text: unknown): string[] {
  const t = str(text)
  return t ? t.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean) : []
}

export const departmentHref = (slug: string) => `${DEPARTMENTS_PATH}/${encodeURIComponent(slug)}`
export const officeHref = (slug: string) => `${OFFICES_PATH}/${encodeURIComponent(slug)}`
export const programmeHref = (slug: string) => `${PROGRAMMES_PATH}/${encodeURIComponent(slug)}`

/** Groups in the order they first appear, so a list sorted by name stays sorted inside each group. */
export function groupBy<T>(items: T[], key: (item: T) => { id: string; label: string }): { id: string; label: string; items: T[] }[] {
  const out = new Map<string, { id: string; label: string; items: T[] }>()
  for (const item of items) {
    const k = key(item)
    const group = out.get(k.id) ?? { ...k, items: [] }
    group.items.push(item)
    out.set(k.id, group)
  }
  return [...out.values()]
}

/** Case- and accent-insensitive by-name order that sorts the same on every machine. */
export const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' })

export type DepartmentCard = { id: number | string; name: string; slug: string; summary: string | null; groupId: string; groupName: string; sample: boolean }
export type ProgrammeCard = {
  id: number | string
  name: string
  slug: string
  level: string | null
  duration: string | null
  campus: string | null
  departmentId: string
  departmentName: string
  sample: boolean
  /** The card picture the programme's record holds (`pageContent.tileImage`), when it has one. */
  tile?: Art
}

export const NO_GROUP = { id: 'none', label: 'Other departments' }

export function toDepartmentCard(d: Doc): DepartmentCard | null {
  const name = str(d.name)
  const slug = str(d.slug)
  if (!name || !slug) return null
  const group = rel(d.facultyGroup)
  return {
    id: d.id,
    name,
    slug,
    summary: str(d.summary),
    groupId: group ? String(group.id) : NO_GROUP.id,
    groupName: str(group?.name) ?? NO_GROUP.label,
    sample: isSample(d),
  }
}

export function toProgrammeCard(p: Doc): ProgrammeCard | null {
  const stored = str(p.name)
  const slug = str(p.slug)
  if (!stored || !slug) return null
  // the full name from the programme profile when the stored name is only the abbreviation ("BS CS")
  const name = programmeDisplayName(stored, profileForDiscipline(slug))
  const dept = rel(p.department)
  const tile = pictureOf(rel(p.pageContent)?.tileImage)
  return {
    id: p.id,
    name,
    slug,
    level: str(p.level),
    duration: str(p.duration),
    campus: str(rel(p.campus)?.name),
    departmentId: dept ? String(dept.id) : 'none',
    departmentName: str(dept?.name) ?? 'Other programmes',
    sample: isSample(p),
    ...(tile ? { tile } : {}),
  }
}
