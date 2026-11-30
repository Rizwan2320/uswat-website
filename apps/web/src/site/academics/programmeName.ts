import type { DisciplineProfile } from './types'

/**
 * The name a programme shows on a card, a list or the programme page hero.
 * A programme profile carries the full name ("BS Computer Science"). A stored CMS record can still hold only the
 * abbreviation ("BS CS", or "CS") from an older seed, and the seed never renames a record that exists, so the full name
 * wins when the stored one is just the abbreviation. A name an editor wrote on purpose is kept.
 */
export function programmeDisplayName(stored: string | null | undefined, profile: Pick<DisciplineProfile, 'name' | 'shortName'> | null | undefined): string {
  const given = stored?.trim() || ''
  const full = profile?.name
  if (!full) return given || (profile ? `BS ${profile.shortName}` : '')
  if (!given) return full
  const short = profile.shortName.trim().toLowerCase()
  const g = given.toLowerCase()
  return g === short || g === `bs ${short}` ? full : given
}
