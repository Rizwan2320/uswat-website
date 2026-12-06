import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, sep } from 'node:path'
import { describe, expect, it } from 'vitest'

import {
  affectsPublic,
  hasGovernance,
  OFFICE_PAGE_ADDRESSES,
  revalidateGoverned,
  pathsFor,
  patternsFor,
  tagsFor,
  typeName,
} from '../../src/plugins/revalidateOnChange'

describe('tagsFor', () => {
  it('names the list and the item, and always the sitemap', () => {
    expect(tagsFor('notices', 7)).toEqual(['list:notices', 'item:notices:7', 'content-sitemap'])
  })
  it('calls the posts collection "news", as the site does', () => {
    expect(typeName('posts')).toBe('news')
    expect(tagsFor('posts', 3)).toEqual(['list:news', 'item:news:3', 'content-sitemap'])
  })
  it('skips the item tag when there is no id', () => {
    expect(tagsFor('events', undefined)).toEqual(['list:events', 'content-sitemap'])
  })
})

describe('pathsFor (journey findings F-3 and F-4)', () => {
  it('drops the home page, the section list and the item page for an article type', () => {
    expect(pathsFor('notices', 'fee-notice')).toEqual(['/', '/notices', '/notices/fee-notice'])
    expect(pathsFor('posts', 'new-lab')).toEqual(['/', '/news', '/news/new-lab'])
  })
  it('encodes the slug and skips the item page when there is none', () => {
    expect(pathsFor('events', 'a b')).toEqual(['/', '/events', '/events/a%20b'])
    expect(pathsFor('jobs', undefined)).toEqual(['/', '/jobs'])
  })
  it('does nothing for collections whose pages are not of this shape', () => {
    expect(pathsFor('pages', 'x')).toEqual([])
    expect(pathsFor('categories', 'x')).toEqual([])
  })
  it('drops the list and the record page for a department, a programme, a person; the record page for an office and a campus (slice 3bm)', () => {
    expect(pathsFor('departments', 'dcst')).toEqual(['/academics/departments', '/academics/departments/dcst'])
    expect(pathsFor('programmes', 'bs-artificial-intelligence')).toEqual(['/academics/programmes', '/academics/programmes/bs-artificial-intelligence'])
    expect(pathsFor('people', 'a b')).toEqual(['/people', '/people/a%20b'])
    expect(pathsFor('offices', 'registrar')).toEqual(['/administration/registrar'])
    expect(pathsFor('campuses', 'main')).toEqual(['/campuses/main'])
  })
  it('skips the record page when there is no slug', () => {
    expect(pathsFor('departments', undefined)).toEqual(['/academics/departments'])
    expect(pathsFor('offices', '')).toEqual([])
  })

  it('refreshes a service page at its own fixed address as well as under /administration', () => {
    expect(pathsFor('offices', 'downloads')).toEqual(['/administration/downloads', '/downloads'])
    expect(pathsFor('offices', 'maincampus')).toEqual(['/administration/maincampus', '/campuses/main'])
    expect(pathsFor('offices', 'merit-list')).toContain('/admissions/merit-lists')
  })
  it('knows the address of every page file that shows an office record (so a new one is not forgotten)', () => {
    const root = join(process.cwd(), 'src/app/(site)/(cms)')
    const found: string[] = []
    const walk = (dir: string): void => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, entry.name)
        if (entry.isDirectory()) walk(full)
        else if (entry.name === 'page.tsx') {
          const m = /<PageProfileRoute slug="([^"]+)"/.exec(readFileSync(full, 'utf8'))
          if (m?.[1] && !full.includes(`${sep}administration${sep}`)) found.push(m[1])
        }
      }
    }
    walk(root)
    expect(found.length).toBeGreaterThan(5)
    for (const slug of found) expect(OFFICE_PAGE_ADDRESSES[slug], slug).toBeTruthy()
  })
  it('a programme also drops every department page, which shows its card; nothing else does', () => {
    expect(patternsFor('programmes')).toEqual(['/academics/departments/[slug]'])
    for (const c of ['departments', 'offices', 'notices', 'people']) expect(patternsFor(c)).toEqual([])
  })
})

describe('affectsPublic', () => {
  it('publish, edit of a live record and unpublish count; a draft does not', () => {
    expect(affectsPublic({ _status: 'published' }, { _status: 'draft' })).toBe(true)
    expect(affectsPublic({ _status: 'published' }, { _status: 'published' })).toBe(true)
    expect(affectsPublic({ _status: 'draft' }, { _status: 'published' })).toBe(true)
    expect(affectsPublic({ _status: 'draft' }, { _status: 'draft' })).toBe(false)
    expect(affectsPublic({ _status: 'draft' }, undefined)).toBe(false)
  })
  it('a collection with no draft stage is always live', () => {
    expect(affectsPublic({}, {})).toBe(true)
    expect(affectsPublic({}, undefined)).toBe(true)
  })
})

type Out = { collections: Array<{ hooks?: { afterChange?: unknown[]; afterDelete?: unknown[] } }> }
const run = (collections: unknown[]): Out =>
  (revalidateGoverned as unknown as (c: unknown) => Out)({ collections })

describe('revalidateGoverned plugin', () => {
  const governed = { slug: 'notices', fields: [{ type: 'group', name: 'governance', fields: [] }] }
  const plain = { slug: 'categories', fields: [{ type: 'text', name: 'title' }] }
  const out = run([governed, plain])

  it('finds governed collections by their governance group', () => {
    expect(hasGovernance(governed as never)).toBe(true)
    expect(hasGovernance(plain as never)).toBe(false)
  })
  it('adds one change hook and one delete hook to governed collections only, keeping existing ones', () => {
    expect(out.collections[0].hooks?.afterChange).toHaveLength(1)
    expect(out.collections[0].hooks?.afterDelete).toHaveLength(1)
    expect(out.collections[1].hooks).toBeUndefined()
    const existing = () => undefined
    const again = run([{ ...governed, hooks: { afterChange: [existing] } }])
    expect(again.collections[0]?.hooks?.afterChange?.[0]).toBe(existing)
    expect(again.collections[0].hooks?.afterChange).toHaveLength(2)
  })
})

// P3w-c: every `list:` tag the public site reads has a collection that refreshes it.
describe('tags the site reads', () => {
  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((f) => {
      const p = join(dir, f)
      return statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(f) ? [p] : []
    })
  const files = walk(join(__dirname, '../../src/site'))
  const literal = new Set<string>()
  let usesTypeTag = false
  for (const f of files) {
    const text = readFileSync(f, 'utf8')
    for (const m of text.matchAll(/'list:([a-z-]+)'/g)) literal.add(m[1])
    if (/`list:\$\{type\}`/.test(text)) usesTypeTag = true
  }
  const governedSlugs = [
    'posts', 'notices', 'events', 'jobs', 'tenders', 'departments', 'programmes', 'people',
    'contact-directory', 'offices', 'campuses', 'merit-lists', 'affiliated-colleges',
  ]
  it('finds the tags (so this test cannot pass by searching nothing)', () => {
    expect(literal.size).toBeGreaterThanOrEqual(3)
    expect(usesTypeTag).toBe(true)
  })
  it('each literal list tag is emitted for a governed collection', () => {
    const emitted = new Set(governedSlugs.map((s) => `list:${typeName(s)}`))
    // Faculty articles are not a governed collection (ADR-0039): the signed receiver refreshes their tag itself, so the tag must appear in that route.
    const route = readFileSync(join(__dirname, '../../src/app/(site)/api/portal/publish/route.ts'), 'utf8')
    for (const t of literal.has('articles') ? ['articles'] : []) expect(route.includes(`'list:${t}'`), `receiver emits list:${t}`).toBe(true)
    for (const t of literal) expect(emitted.has(`list:${t}`) || t === 'articles', `list:${t}`).toBe(true)
  })
  it('each article type tag (list:{type}) is emitted', () => {
    const cfg = readFileSync(join(__dirname, '../../src/site/articles/config.ts'), 'utf8')
    const types = [...cfg.matchAll(/^  ([a-z]+): \{\n\s+path:/gm)].map((m) => m[1])
    expect(types.length).toBeGreaterThanOrEqual(5)
    const emitted = new Set(governedSlugs.map((s) => typeName(s)))
    for (const t of types) expect(emitted.has(t), t).toBe(true)
  })
})
