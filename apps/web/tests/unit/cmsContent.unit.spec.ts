import { describe, expect, it } from 'vitest'

import { ACADEMIC_ICONS } from '../../src/collections/academics/pageFields'
import {
  departmentPageContent,
  programmePageContent,
} from '../../src/collections/academics/profileToCms'
import {
  KNOWN_ICONS,
  applyDepartmentContent,
  alumniCardsOf,
  applyProgrammeContent,
  defaultDepartmentStats,
  defaultProgrammeStats,
  headOf,
  pictureOf,
  statsOf,
  teamOf,
} from '../../src/site/academics/cmsContent'
import { departmentProfiles, disciplineProfiles, disciplinesOf } from '../../src/site/academics/profiles'

const dcst = departmentProfiles.find((p) => p.slug === 'dcst')!
const cs = disciplineProfiles.find((p) => p.slug === 'bs-computer-science')!

describe('the CMS drives the rich pages (slice 3ar)', () => {
  it('knows exactly the icons the collection offers', () => {
    expect([...KNOWN_ICONS].sort()).toEqual([...ACADEMIC_ICONS].sort())
  })

  it.each(departmentProfiles.map((p) => [p.slug, p] as const))(
    'department %s: the profile seeded into the CMS and merged back is the same page',
    (_slug, profile) => {
      // a coordinator's programmes are record ids in the CMS: here the id of a programme is its slug
      const ids = new Map(disciplinesOf(profile.slug).map((d) => [d.slug, d.slug] as const))
      const doc = { id: 1, pageContent: departmentPageContent(profile, ids) }
      const merged = applyDepartmentContent(profile, doc, ids)
      // the statistics bar is the one addition: the seed writes the figures the page counted, so they must read the same
      expect(merged.stats).toEqual(defaultDepartmentStats(profile, disciplinesOf(profile.slug).length))
      expect({ ...merged, stats: undefined }).toEqual(profile)
    },
  )

  it.each(disciplineProfiles.map((p) => [p.slug, p] as const))(
    'programme %s: the profile seeded into the CMS and merged back is the same page',
    (_slug, profile) => {
      const doc = { id: 1, pageContent: programmePageContent(profile) }
      const merged = applyProgrammeContent(profile, doc)
      expect(merged.stats).toEqual(defaultProgrammeStats(profile))
      expect({ ...merged, stats: undefined }).toEqual(profile)
    },
  )

  it('an empty record changes nothing', () => {
    expect(applyDepartmentContent(dcst, { id: 1 })).toEqual(dcst)
    expect(applyDepartmentContent(dcst, { id: 1, pageContent: {} })).toEqual(dcst)
    expect(applyProgrammeContent(cs, { id: 1, pageContent: null })).toEqual(cs)
  })

  it('a filled section replaces the profile section and nothing else', () => {
    const ids = new Map(disciplinesOf(dcst.slug).map((d) => [d.slug, d.slug] as const))
    const doc = {
      id: 1,
      pageContent: {
        ...departmentPageContent(dcst, ids),
        labs: [{ title: 'New lab', text: 'A lab the head added.', tools: ['Linux'] }],
      },
    }
    const out = applyDepartmentContent(dcst, doc, ids)
    expect(out.labs.map((l) => l.title)).toEqual(['New lab'])
    expect(out.labs[0]!.art).toEqual(dcst.labs[0]!.art)
    expect(out.labs[0]!.tools).toEqual(['Linux'])
    expect({ ...out, labs: dcst.labs, stats: undefined }).toEqual(dcst)
  })

  it('an emptied section falls back to the profile', () => {
    const doc = { id: 1, pageContent: { ...departmentPageContent(dcst), faq: [] } }
    expect(applyDepartmentContent(dcst, doc).faq).toEqual(dcst.faq)
  })

  it('skips rows that are half filled, and an icon it does not know becomes a safe one', () => {
    const doc = {
      id: 1,
      pageContent: {
        highlights: [
          { icon: 'code', title: 'Only a title', text: '   ' },
          { icon: 'not-an-icon', title: 'Both', text: 'Words' },
        ],
      },
    }
    expect(applyDepartmentContent(dcst, doc).highlights).toEqual([
      { icon: 'spark', title: 'Both', text: 'Words' },
    ])
  })

  it('a text field replaces the profile text, a blank one does not', () => {
    const doc = { id: 1, pageContent: { tagline: '  A new line.  ', intro: '   ' } }
    const out = applyDepartmentContent(dcst, doc)
    expect(out.tagline).toBe('A new line.')
    expect(out.intro).toBe(dcst.intro)
  })

  it('a programme curriculum is built from semester rows, in year order, with both terms', () => {
    const doc = {
      id: 1,
      pageContent: {
        curriculum: [
          { year: 2, term: '2', courses: ['B'] },
          { year: 1, term: '1', courses: ['A'] },
          { year: 9, term: '1', courses: ['ignored'] },
        ],
      },
    }
    const years = applyProgrammeContent(cs, doc).years
    expect(years).toEqual([
      { year: 1, semesters: [{ name: 'Semester 1', courses: ['A'] }, { name: 'Semester 2', courses: [] }] },
      { year: 2, semesters: [{ name: 'Semester 3', courses: [] }, { name: 'Semester 4', courses: ['B'] }] },
    ])
  })

  it('uses a Media record as a picture only when it has an address and a size', () => {
    expect(pictureOf({ url: '/m/a.webp', alt: 'A lab', width: 900, height: 600 })).toEqual({
      src: '/m/a.webp',
      alt: 'A lab',
      width: 900,
      height: 600,
    })
    expect(pictureOf(7)).toBeNull()
    expect(pictureOf({ url: '/m/a.webp' })).toBeNull()
    expect(pictureOf(null)).toBeNull()
  })

  it('the seeded text fits the collection limits, so the seed can be saved and published', () => {
    const longest = (xs: string[]) => Math.max(0, ...xs.map((x) => x.length))
    for (const p of departmentProfiles) {
      const c = departmentPageContent(p)
      expect(c.about.length, p.slug).toBeLessThanOrEqual(4)
      expect(longest(c.about.map((r) => r.text)), `${p.slug} about`).toBeLessThanOrEqual(900)
      expect(c.highlights.length).toBeLessThanOrEqual(6)
      expect(c.labs.length).toBeLessThanOrEqual(6)
      expect(c.researchAreas.length).toBeLessThanOrEqual(6)
      expect(c.careers.length).toBeLessThanOrEqual(8)
      expect(c.studentLife.length).toBeLessThanOrEqual(6)
      expect(c.faq.length).toBeLessThanOrEqual(12)
      expect(longest([c.intro]), `${p.slug} intro`).toBeLessThanOrEqual(300)
      expect(longest([c.tagline]), `${p.slug} tagline`).toBeLessThanOrEqual(140)
      for (const r of [...c.highlights, ...c.careers, ...c.studentLife, ...c.researchAreas]) {
        expect(r.title.length, `${p.slug} ${r.title}`).toBeLessThanOrEqual(80)
        expect(r.text.length, `${p.slug} ${r.title}`).toBeLessThanOrEqual(300)
      }
      for (const f of c.faq) {
        expect(f.question.length).toBeLessThanOrEqual(160)
        expect(f.answer.length, `${p.slug} ${f.question}`).toBeLessThanOrEqual(600)
      }
    }
    for (const p of disciplineProfiles) {
      const c = programmePageContent(p)
      expect(c.curriculum.length, p.slug).toBeLessThanOrEqual(12)
      expect(c.outcomes.length).toBeLessThanOrEqual(8)
      expect(c.skills.length).toBeLessThanOrEqual(6)
      for (const r of c.curriculum) expect(r.courses.length, p.slug).toBeLessThanOrEqual(8)
      expect(longest([c.summary]), `${p.slug} summary`).toBeLessThanOrEqual(240)
      expect(longest(c.about.map((r) => r.text))).toBeLessThanOrEqual(900)
      expect(longest(c.outcomes.map((r) => r.text)), `${p.slug} outcome`).toBeLessThanOrEqual(200)
    }
  })
})

describe('the seed never overwrites an edit (slice 3ar)', () => {
  it('fills only the sections the record has not got', async () => {
    const { missingSections } = await import('../../scripts/seed-page-content')
    const wanted = { tagline: 'T', labs: [{ title: 'L' }], faq: [{ question: 'q' }], intro: 'I' }
    expect(missingSections(undefined, wanted)).toEqual(wanted)
    expect(missingSections({ tagline: 'Mine', labs: [] }, wanted)).toEqual({
      labs: [{ title: 'L' }],
      faq: [{ question: 'q' }],
      intro: 'I',
    })
    expect(missingSections({ tagline: 'a', labs: [1], faq: [1], intro: 'b' }, wanted)).toEqual({})
  })
})

describe('alumni on the rich pages (slice 3at)', () => {
  const row = (over: Record<string, unknown> = {}) => ({
    id: 'a1',
    name: 'Amina Khan',
    classOf: 2024,
    kind: 'Thesis',
    headline: 'A thesis on road safety',
    summary: 'Two sentences.',
    ...over,
  })

  it('turns a filled row into a card with no Sample tag, and a safe link', () => {
    const [c] = alumniCardsOf([row({ workUrl: 'https://example.org/thesis' })])
    expect(c).toMatchObject({
      name: 'Amina Khan',
      classOf: 2024,
      kind: 'Thesis',
      sample: false,
      href: 'https://example.org/thesis',
      external: true,
      summary: 'Two sentences.',
      photo: null,
    })
  })

  it('leaves out a row with no name, headline, year or known kind, and drops an unsafe link', () => {
    const cards = alumniCardsOf([
      row({ name: '' }),
      row({ headline: ' ' }),
      row({ classOf: null }),
      row({ kind: 'Poem' }),
      row({ workUrl: 'javascript:alert(1)' }),
    ])
    expect(cards).toHaveLength(1)
    expect(cards[0]!.href).toBeNull()
    expect(cards[0]!.external).toBe(false)
  })

  it('uses a photograph only with an address and alt text', () => {
    const media = { url: '/api/media/file/a.jpg', width: 400, height: 500, alt: 'Amina Khan' }
    expect(alumniCardsOf([row({ photo: media })])[0]!.photo).toEqual({
      src: '/api/media/file/a.jpg',
      alt: 'Amina Khan',
    })
    expect(alumniCardsOf([row({ photo: { ...media, alt: '' } })])[0]!.photo).toBeNull()
  })

  it('replaces the page’s own alumni when the CMS has some, and keeps them when it has none', () => {
    const doc = { id: 1, pageContent: { alumni: [row()] } }
    expect(applyDepartmentContent(dcst, doc).alumniCards).toHaveLength(1)
    expect(applyProgrammeContent(cs, doc).alumniCards).toHaveLength(1)
    const empty = { id: 1, pageContent: { alumni: [] } }
    expect(applyDepartmentContent(dcst, empty).alumniCards).toBeUndefined()
    expect(applyProgrammeContent(cs, empty).alumniCards).toBeUndefined()
  })
})

describe('the statistics bar and the head card are editable (slice 3br)', () => {
  const row = (icon: string, value: string, label: string) => ({ icon, value, label })

  it('a page nobody edited has no stats of its own, so it counts its own figures', () => {
    expect(applyDepartmentContent(dcst, { id: 1 }).stats).toBeUndefined()
    expect(applyProgrammeContent(cs, { id: 1, pageContent: {} }).stats).toBeUndefined()
  })

  it('the counted figures are the ones the page showed before: programmes, duration, labs, research areas', () => {
    const d = defaultDepartmentStats(dcst, 5)
    expect(d.map((s) => s.label)).toEqual([
      'degree programmes',
      dcst.durationNote ?? 'eight semesters each',
      'laboratories',
      'research areas',
    ])
    expect(d.map((s) => s.value)).toEqual(['5', dcst.durationText ?? '4 years', String(dcst.labs.length), String(dcst.research.length)])
    expect(defaultProgrammeStats(cs).map((s) => s.label)).toEqual(['years', 'semesters', 'courses in the plan', 'elective tracks'])
  })

  it('the head’s rows replace the counted figures, on a department and on a programme', () => {
    const rows = [row('cap', '7', 'degree programmes'), row('trophy', '120+', 'graduates a year')]
    const dept = applyDepartmentContent(dcst, { id: 1, pageContent: { stats: rows } })
    expect(dept.stats).toEqual(rows)
    const prog = applyProgrammeContent(cs, { id: 1, pageContent: { stats: rows } })
    expect(prog.stats).toEqual(rows)
  })

  it('drops half-filled rows, keeps at most five, and turns an unknown icon into a safe one', () => {
    const out = statsOf([
      row('cap', '1', 'one'),
      row('cap', '  ', 'no figure'),
      row('cap', '2', ''),
      row('not-an-icon', '3', 'three'),
      row('book', '4', 'four'),
      row('flask', '5', 'five'),
      row('search', '6', 'six'),
      row('code', '7', 'seven'),
    ])
    expect(out.map((s) => s.value)).toEqual(['1', '3', '4', '5', '6'])
    expect(out[1]!.icon).toBe('spark')
    expect(statsOf(null)).toEqual([])
  })

  const head = dcst.team.find((m) => m.role === 'head')!
  const others = dcst.team.filter((m) => m.role !== 'head')

  it('an empty head card changes nothing', () => {
    expect(headOf(dcst.team, undefined)).toBe(dcst.team)
    expect(headOf(dcst.team, { name: '  ', qualifications: [] })).toBe(dcst.team)
  })

  it('each part the CMS holds replaces that part of the head, and the rest stays', () => {
    const team = headOf(dcst.team, {
      title: 'Associate Professor and Chairman',
      qualifications: [{ text: 'PhD, an example university' }, { text: ' ' }, { text: 'Twelve years of teaching' }],
    })
    const h = team.find((m) => m.role === 'head')!
    expect(h.name).toBe(head.name)
    expect(h.title).toBe('Associate Professor and Chairman')
    expect(h.qualifications).toEqual(['PhD, an example university', 'Twelve years of teaching'])
    expect(h.photo).toBe(head.photo)
    expect(team.filter((m) => m.role !== 'head')).toEqual(others)
    expect(team.indexOf(h)).toBe(dcst.team.indexOf(head))
  })

  it('a portrait from the media library and a new name and role tag reach the one head entry both cards read', () => {
    const out = applyDepartmentContent(dcst, {
      id: 1,
      pageContent: {
        headCard: {
          name: 'Dr Example Head',
          roleLabel: 'Chairperson',
          photo: { url: '/m/head.webp', alt: 'Portrait of Dr Example Head', width: 800, height: 1000 },
        },
      },
    })
    const h = out.team.find((m) => m.role === 'head')!
    expect(h).toMatchObject({ name: 'Dr Example Head', roleLabel: 'Chairperson', photo: '/m/head.webp', role: 'head' })
    expect(out.team.filter((m) => m.role === 'head')).toHaveLength(1)
  })

  it('a department with no head in code gets one from the CMS card, when the card has a name', () => {
    const noHead = { ...dcst, team: others }
    expect(headOf(noHead.team, { title: 'Only a title' })).toBe(noHead.team)
    const made = headOf(noHead.team, { name: 'Dr New Head', title: 'Chairman' })
    expect(made[0]).toMatchObject({ role: 'head', name: 'Dr New Head', title: 'Chairman' })
    expect(made.slice(1)).toEqual(others)
  })

  it('the seed fills an empty head card (a group reads back as an object of nulls) but never one a head has started', async () => {
    const { missingSections } = await import('../../scripts/seed-page-content')
    const wanted = { headCard: { name: 'Dr A', qualifications: [{ text: 'PhD' }] } }
    const empty = { headCard: { name: null, roleLabel: null, title: null, photo: null, qualifications: [] } }
    expect(missingSections(empty, wanted)).toEqual(wanted)
    expect(missingSections({ headCard: { name: 'Mine' } }, wanted)).toEqual({})
  })
})

describe('the coordinator and faculty cards are editable (slice 3bs)', () => {
  const head = dcst.team.find((m) => m.role === 'head')!
  const people = dcst.team.filter((m) => m.role !== 'head')
  const slugs = new Map([['11', 'bs-computer-science'], ['12', 'bs-software-engineering']])

  it('an empty or missing list keeps the standard team', () => {
    expect(teamOf(dcst.team, undefined)).toBe(dcst.team)
    expect(teamOf(dcst.team, [])).toBe(dcst.team)
    expect(teamOf(dcst.team, [{ role: 'member', name: '  ', title: 'x' }])).toBe(dcst.team)
  })

  it('rows replace the coordinators and members, the head stays first, and the CMS order is kept', () => {
    const out = teamOf(
      dcst.team,
      [
        { role: 'member', name: 'Dr Second', title: 'Lecturer' },
        { role: 'coordinator', name: 'Dr First', title: 'Assistant Professor', roleLabel: 'Coordinator, BS CS', coordinates: [11, '12'] },
      ],
      slugs,
    )
    expect(out[0]).toBe(head)
    expect(out.slice(1).map((m) => m.name)).toEqual(['Dr Second', 'Dr First'])
    expect(out.slice(1).map((m) => m.role)).toEqual(['member', 'coordinator'])
    expect(out[2]).toMatchObject({ roleLabel: 'Coordinator, BS CS', coordinates: ['bs-computer-science', 'bs-software-engineering'] })
    expect(out.some((m) => people.includes(m))).toBe(false)
  })

  it('a person who is already in the profile keeps their id and photograph until the row has its own portrait', () => {
    const known = people.find((m) => m.photo)
    expect(known, 'the DCST profile has a member with a photograph').toBeTruthy()
    const kept = teamOf(dcst.team, [{ role: known!.role, name: ` ${known!.name.toUpperCase()} `, title: 'New title' }])
    expect(kept.find((x) => x.role !== 'head')).toMatchObject({ id: known!.id, photo: known!.photo, title: 'New title' })
    const own = teamOf(dcst.team, [{ role: known!.role, name: known!.name, photo: { url: '/m/own.webp', alt: 'Portrait', width: 800, height: 1000 } }])
    expect(own.find((x) => x.role !== 'head')!.photo).toBe('/m/own.webp')
  })

  it('a member has no programmes; an unknown role becomes a member; a programme that cannot be resolved is dropped', () => {
    const out = teamOf(
      dcst.team,
      [
        { role: 'member', name: 'A', title: 't', coordinates: [11] },
        { role: 'dean', name: 'B', title: 't' },
        { role: 'coordinator', name: 'C', title: 't', coordinates: [99, { id: 12, slug: 'bs-data-science' }] },
      ],
      slugs,
    )
    const [, a, b, c] = out
    expect(a!.coordinates).toBeUndefined()
    expect(b!.role).toBe('member')
    expect(c!.coordinates).toEqual(['bs-data-science'])
  })

  it('reads qualifications as a list and leaves out empty ones', () => {
    const out = teamOf(dcst.team, [{ role: 'member', name: 'A', title: 't', qualifications: ['PhD', ' ', 'MSc'] }])
    expect(out[1]!.qualifications).toEqual(['PhD', 'MSc'])
    expect(teamOf(dcst.team, [{ role: 'member', name: 'A', title: 't', qualifications: [] }])[1]!.qualifications).toBeUndefined()
  })

  it('reaches the page through the department record', () => {
    const merged = applyDepartmentContent(
      dcst,
      { id: 1, pageContent: { team: [{ role: 'coordinator', name: 'Dr New', title: 'AP', coordinates: [11] }] } },
      slugs,
    )
    expect(merged.team.filter((m) => m.role === 'coordinator').map((m) => m.name)).toEqual(['Dr New'])
    expect(merged.team.filter((m) => m.role === 'member')).toEqual([])
  })
})
