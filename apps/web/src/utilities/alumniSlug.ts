/**
 * The address part of an alumni work page (`/alumni/research/{slug}`). Pure, so the admin hook that fixes
 * the slugs on save and the site mapper that reads them agree on exactly the same rule.
 */
export const ALUMNI_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/** Lower-case letters and digits joined by single hyphens; "" when nothing usable is left (for example an Urdu-only title). */
export function slugOf(text: string | null | undefined): string {
  return (text ?? '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '')
}

/**
 * One slug per row, in row order: the slug the editor typed when it is valid, otherwise one made from the title, then the
 * name, then `alumni-{n}`. A slug already taken by an earlier row gets `-2`, `-3`, and so on, so every page has its own address.
 */
export function uniqueAlumniSlugs(rows: ReadonlyArray<{ slug?: string | null; title?: string | null; name?: string | null }>): string[] {
  const taken = new Set<string>()
  return rows.map((r, i) => {
    const typed = (r.slug ?? '').trim()
    const base = (ALUMNI_SLUG_RE.test(typed) ? typed : '') || slugOf(r.title) || slugOf(r.name) || `alumni-${i + 1}`
    let slug = base
    for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`
    taken.add(slug)
    return slug
  })
}
