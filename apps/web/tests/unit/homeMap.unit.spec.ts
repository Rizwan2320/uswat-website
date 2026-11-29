import { describe, expect, it } from 'vitest'

import { hero, heroSlides } from '../../src/site/content/hero'
import { stats } from '../../src/site/content/stats'
import { admissions } from '../../src/site/content/admissions'
import { applyLink, nav } from '../../src/site/content/nav'
import { portals } from '../../src/site/content/portals'
import { leadership } from '../../src/site/content/leadership'
import {
  toAdmissions,
  toAlumni,
  toHeroContent,
  toHeroSlides,
  navStyle,
  telHref,
  toApply,
  toNav,
  toFooter,
  toLeadership,
  toPortals,
  toStats,
  toTopBar,
  type HomeDoc,
} from '../../src/site/home/homeMap'

const media = (over: Record<string, unknown> = {}) => ({
  url: '/api/media/file/a.jpg',
  alt: 'A lecture hall',
  width: 1600,
  height: 900,
  ...over,
})
const slide = (over: Record<string, unknown> = {}) => ({
  image: media(),
  primary: { label: 'Explore Programs', href: '/academics', icon: 'cap' as const },
  secondary: { label: 'Admissions', href: 'https://example.test/a', icon: 'document' as const },
  ...over,
})
const stat = (over: Record<string, unknown> = {}) => ({
  value: 80,
  suffix: '+',
  label: 'Programs',
  icon: 'cap' as const,
  sample: false,
  source: 'Registrar',
  verifiedAt: '2026-11-08T00:00:00.000Z',
  ...over,
})

describe('toHeroSlides', () => {
  it('uses the files when the global is missing or empty', () => {
    expect(toHeroSlides(null, heroSlides)).toBe(heroSlides)
    expect(toHeroSlides({ slides: [] }, heroSlides)).toBe(heroSlides)
  })

  it('maps three complete slides, with the focal point as a CSS position', () => {
    const doc: HomeDoc = {
      slides: [slide({ image: media({ focalX: 40.4, focalY: 70 }) }), slide(), slide()],
    }
    const out = toHeroSlides(doc, heroSlides)
    expect(out).toHaveLength(3)
    expect(out[0]).toEqual({
      image: {
        src: '/api/media/file/a.jpg',
        alt: 'A lecture hall',
        width: 1600,
        height: 900,
        focus: '40% 70%',
      },
      primary: { label: 'Explore Programs', href: '/academics', icon: 'cap' },
      secondary: { label: 'Admissions', href: 'https://example.test/a', icon: 'document' },
    })
    expect(out[1]!.image).not.toHaveProperty('focus')
  })

  it('skips a slide whose picture cannot be shown or whose button is incomplete, and falls back below three', () => {
    const bad = [
      slide({ image: 7 }),
      slide({ image: media({ alt: '' }) }),
      slide({ image: media({ url: null }) }),
      slide({ secondary: { label: 'x', href: '' } }),
    ]
    expect(toHeroSlides({ slides: [...bad, slide(), slide()] }, heroSlides)).toBe(heroSlides)
    expect(toHeroSlides({ slides: [...bad, slide(), slide(), slide()] }, heroSlides)).toHaveLength(
      3,
    )
  })
})

describe('toStats', () => {
  it('uses the files when the global is missing or short', () => {
    expect(toStats(null, stats)).toBe(stats)
    expect(toStats({ stats: [stat(), stat()] }, stats)).toBe(stats)
  })

  it('maps figures with their source, date and sample flag', () => {
    const out = toStats(
      {
        stats: [
          stat(),
          stat({ value: 0, suffix: '', sample: true, source: null, verifiedAt: null }),
          stat({ label: 'Faculty', icon: 'person' }),
        ],
      },
      stats,
    )
    expect(out).toHaveLength(3)
    expect(out[0]).toEqual({
      id: 'home-stat-1',
      value: 80,
      suffix: '+',
      label: 'Programs',
      icon: 'cap',
      source: 'Registrar',
      verifiedAt: '2026-11-08',
    })
    expect(out[1]).toEqual({
      id: 'home-stat-2',
      value: 0,
      label: 'Programs',
      icon: 'cap',
      sample: true,
    })
  })

  it('drops a figure with no label or icon', () => {
    const out = toStats(
      { stats: [stat({ label: '' }), stat({ icon: null }), stat(), stat(), stat()] },
      stats,
    )
    expect(out).toHaveLength(3)
  })
})

describe('toAdmissions', () => {
  it('uses the file when the global holds nothing (null, or a group of empty fields)', () => {
    expect(toAdmissions(null, admissions).deadlineISO).toBe(admissions.deadlineISO)
    const empty = {
      session: null,
      deadline: null,
      applyUrl: null,
      closedUrl: null,
      closedDetail: null,
      servicesHeading: null,
    }
    const out = toAdmissions({ admissions: empty }, admissions)
    expect(out).toMatchObject({
      session: admissions.session,
      deadlineISO: admissions.deadlineISO,
      applyUrl: admissions.applyUrl,
    })
  })

  it('takes the edited fields and keeps the others', () => {
    const out = toAdmissions(
      {
        admissions: {
          session: ' Spring 2027 ',
          deadline: '2027-01-15T12:00:00.000Z',
          closedDetail: '',
        },
      },
      admissions,
    )
    expect(out.session).toBe('Spring 2027')
    expect(out.deadlineISO).toBe('2027-01-15T23:59:59+05:00')
    expect(out.closedDetail).toBe(admissions.closedDetail)
    expect(out.applyUrl).toBe(admissions.applyUrl)
  })

  it('an editor who fills the group but leaves the date empty gets Closed, not the old date', () => {
    const out = toAdmissions({ admissions: { session: 'Fall 2027' } }, admissions)
    expect(new Date(out.deadlineISO).getTime()).toBeLessThan(Date.now())
  })
})

describe('toPortals', () => {
  const row = (over: Record<string, unknown> = {}) => ({
    title: 'Library',
    description: 'Books and journals',
    href: '/library',
    icon: 'book' as const,
    ...over,
  })

  it('uses the file for no rows or too few usable rows', () => {
    expect(toPortals(null, portals)).toBe(portals)
    expect(toPortals({ portals: [row(), row()] }, portals)).toBe(portals)
    expect(toPortals({ portals: [row(), row(), row({ href: '' })] }, portals)).toBe(portals)
  })

  it('maps three or more complete rows in order, with stable ids', () => {
    const out = toPortals(
      {
        portals: [
          row({ title: 'A' }),
          row({ title: 'B' }),
          row({ title: 'C' }),
          row({ title: 'D', icon: 'gear' }),
        ],
      },
      portals,
    )
    expect(out.map((p) => p.title)).toEqual(['A', 'B', 'C', 'D'])
    expect(out.map((p) => p.id)).toEqual([
      'home-portal-1',
      'home-portal-2',
      'home-portal-3',
      'home-portal-4',
    ])
    expect(out[3]).toEqual({
      id: 'home-portal-4',
      title: 'D',
      description: 'Books and journals',
      href: '/library',
      icon: 'gear',
    })
  })
})

const vcPhoto = { src: '/images/vc.webp', alt: 'The standard portrait', width: 450, height: 438 }

describe('toLeadership', () => {
  it('keeps the sourced message and photograph when nothing is entered', () => {
    const base = { ...leadership, photo: vcPhoto }
    expect(toLeadership(null, leadership, vcPhoto)).toEqual(base)
    expect(toLeadership({ leadership: {} }, leadership, vcPhoto)).toEqual(base)
    expect(
      toLeadership({ leadership: { name: '  ', paragraphs: [{ text: ' ' }, { text: null }] } }, leadership, vcPhoto),
    ).toEqual(base)
  })

  it('replaces only the fields that were filled', () => {
    const out = toLeadership({ leadership: { name: ' New Name ', closing: 'Regards,' } }, leadership, vcPhoto)
    expect(out.name).toBe('New Name')
    expect(out.closing).toBe('Regards,')
    expect(out.role).toBe(leadership.role)
    expect(out.quote).toBe(leadership.quote)
    expect(out.fullMessage).toEqual(leadership.fullMessage)
    expect(out.photo).toEqual(vcPhoto)
  })

  it('takes the paragraphs in order, drops empty ones and counts them as complete', () => {
    const out = toLeadership(
      { leadership: { paragraphs: [{ text: 'One' }, { text: '' }, { text: ' Two ' }, { text: 'Three' }] } },
      { ...leadership, fullMessageComplete: false },
      vcPhoto,
    )
    expect(out.fullMessage).toEqual(['One', 'Two', 'Three'])
    expect(out.fullMessageComplete).toBe(true)
  })

  it('uses the uploaded photograph when it can be shown, and the standard one otherwise', () => {
    const up = { url: '/api/media/file/vc.png', alt: 'New portrait', width: 800, height: 900, focalX: 40, focalY: 20 }
    expect(toLeadership({ leadership: { photo: up } }, leadership, vcPhoto).photo).toEqual({
      src: '/api/media/file/vc.png',
      alt: 'New portrait',
      width: 800,
      height: 900,
      focus: '40% 20%',
    })
    // a bare id (not loaded), a missing alt text or no size cannot be shown
    expect(toLeadership({ leadership: { photo: 7 } }, leadership, vcPhoto).photo).toEqual(vcPhoto)
    expect(toLeadership({ leadership: { photo: { ...up, alt: '' } } }, leadership, vcPhoto).photo).toEqual(vcPhoto)
    expect(toLeadership({ leadership: { photo: { ...up, width: null } } }, leadership, vcPhoto).photo).toEqual(vcPhoto)
  })
})

describe('toHeroContent', () => {
  it('keeps the sourced words when nothing is entered', () => {
    expect(toHeroContent(null, hero)).toBe(hero)
    expect(toHeroContent({ hero: {} }, hero)).toEqual(hero)
    expect(toHeroContent({ hero: { lineOne: '  ', accent: null, sub: '' } }, hero)).toEqual(hero)
  })

  it('replaces only the parts that were filled', () => {
    const out = toHeroContent({ hero: { lineTwo: ' Quality Learning ', sub: 'A new sentence.' } }, hero)
    expect(out.lines[0]).toEqual(hero.lines[0])
    expect(out.lines[1]).toEqual({ text: 'Quality Learning' })
    expect(out.lines[2]).toEqual(hero.lines[2])
    expect(out.sub).toBe('A new sentence.')
    expect(out.eyebrow).toBe(hero.eyebrow)
  })

  it('builds the third line from its words and the highlighted word', () => {
    expect(toHeroContent({ hero: { accent: 'Impact' } }, hero).lines[2]).toEqual({ text: 'with', accent: 'Impact' })
    expect(toHeroContent({ hero: { lineThree: 'and', accent: 'Purpose' } }, hero).lines[2]).toEqual({
      text: 'and',
      accent: 'Purpose',
    })
    expect(toHeroContent({ hero: { lineThree: 'and' } }, hero).lines[2]).toEqual({ text: 'and', accent: 'Relevance' })
  })
})

const barFallback = { place: 'Swat, KP', established: 'Established in 2010', studentUrl: 'https://s.test/', facultyUrl: '/people' }
const footFallback = {
  tagline: 'The tagline',
  address: { footerLine: 'Old street, Swat', sample: true },
  phone: { display: '0946-730510', tel: '+92946730510', note: 'Office of the Vice Chancellor' },
  email: 'webmaster@uswat.edu.pk',
  social: [
    { id: 'facebook', label: 'Facebook', href: 'https://www.facebook.com/old/' },
    { id: 'youtube', label: 'YouTube', href: 'https://www.youtube.com/old' },
  ],
  mapHref: 'https://map.test/old',
  quick: [{ label: 'About Us', href: '/about' }],
  useful: [{ label: 'News', href: '/news' }],
}

describe('toTopBar', () => {
  it('keeps the standard bar when nothing is entered', () => {
    expect(toTopBar(null, barFallback)).toEqual(barFallback)
    expect(toTopBar({ topBar: { place: ' ', studentUrl: '' } }, barFallback)).toEqual(barFallback)
  })
  it('replaces only what was filled, and never takes an unsafe link', () => {
    const out = toTopBar(
      { topBar: { place: ' Mingora ', studentUrl: 'javascript:alert(1)', facultyUrl: 'https://f.test/in' } },
      barFallback,
    )
    expect(out).toEqual({ ...barFallback, place: 'Mingora', facultyUrl: 'https://f.test/in' })
  })
})

describe('telHref', () => {
  it('works out the number to dial', () => {
    expect(telHref('0946-730510')).toBe('+92946730510')
    expect(telHref('+92 946 730510')).toBe('+92946730510')
    expect(telHref('0092 946 730510')).toBe('+92946730510')
    expect(telHref('(0946) 730510')).toBe('+92946730510')
  })
  it('gives up on anything it cannot read', () => {
    expect(telHref('call me')).toBeNull()
    expect(telHref('12')).toBeNull()
  })
})

describe('toFooter', () => {
  it('keeps the standard footer, Sample tag included, when nothing is entered', () => {
    const out = toFooter(null, footFallback)
    expect(out.addressLine).toBe('Old street, Swat')
    expect(out.addressSample).toBe(true)
    expect(out.phone).toEqual(footFallback.phone)
    expect(out.social).toEqual(footFallback.social)
    expect(out.quick).toEqual(footFallback.quick)
    expect(toFooter({ footer: { quickLinks: [{ label: '', href: '/x' }, { label: 'y', href: '' }] } }, footFallback).quick).toEqual(
      footFallback.quick,
    )
  })
  it('an address the editor typed loses the Sample tag', () => {
    const out = toFooter({ footer: { address: ' Charbagh, Swat ' } }, footFallback)
    expect(out.addressLine).toBe('Charbagh, Swat')
    expect(out.addressSample).toBe(false)
  })
  it('a telephone gives its dialling link, and keeps the old one when it cannot be read', () => {
    expect(toFooter({ footer: { phone: '0300-1234567' } }, footFallback).phone).toMatchObject({
      display: '0300-1234567',
      tel: '+923001234567',
    })
    expect(toFooter({ footer: { phone: 'abc' } }, footFallback).phone).toMatchObject({ display: 'abc', tel: '+92946730510' })
  })
  it('replaces the filled icons and links, ignores unsafe ones and a bad email', () => {
    const out = toFooter(
      { footer: { facebook: 'https://fb.test/new', youtube: 'javascript:x', mapUrl: 'https://m.test/new', email: 'not an email' } },
      footFallback,
    )
    expect(out.social).toEqual([
      { id: 'facebook', label: 'Facebook', href: 'https://fb.test/new' },
      footFallback.social[1],
    ])
    expect(out.mapHref).toBe('https://m.test/new')
    expect(out.email).toBe('webmaster@uswat.edu.pk')
  })
  it('takes complete safe link rows in order, and drops the rest', () => {
    const out = toFooter(
      {
        footer: {
          usefulLinks: [
            { label: 'One', href: '/one' },
            { label: 'Bad', href: 'javascript:x' },
            { label: 'Two', href: 'https://two.test' },
          ],
        },
      },
      footFallback,
    )
    expect(out.useful).toEqual([
      { label: 'One', href: '/one' },
      { label: 'Two', href: 'https://two.test' },
    ])
  })
})

describe('toNav', () => {
  it('keeps the standard menu when nothing complete is entered', () => {
    expect(toNav(null, nav)).toEqual(nav)
    expect(toNav({ navigation: { items: [] } }, nav)).toEqual(nav)
    expect(toNav({ navigation: { items: [{ label: '', href: '/x' }, { label: 'y', href: 'javascript:alert(1)' }] } }, nav)).toEqual(nav)
  })

  it('the list in the admin is the whole menu, in its order', () => {
    const out = toNav(
      {
        navigation: {
          items: [
            { label: 'Research', href: '/research' },
            { label: 'Home', href: '/' },
            { label: 'Library', href: 'https://lib.test/', children: [] },
          ],
        },
      },
      nav,
    )
    expect(out.map((i) => i.label)).toEqual(['Research', 'Home', 'Library'])
    expect(out[0]!.external).toBeUndefined()
    expect(out[2]).toEqual({ label: 'Library', href: 'https://lib.test/', external: true })
  })

  it('builds sub-links from complete safe rows, with an icon, and marks outside addresses external', () => {
    const [item] = toNav(
      {
        navigation: {
          items: [
            {
              label: 'About',
              href: '/about',
              hideExplore: true,
              children: [
                { label: 'One', href: '/one', icon: 'people' },
                { label: 'Two', href: 'https://two.test', icon: 'Bad Icon' },
                { label: 'Bad', href: 'javascript:x', icon: 'cap' },
                { label: '', href: '/z' },
              ],
            },
          ],
        },
      },
      nav,
    )
    expect(item!.noExplore).toBe(true)
    expect(item!.children).toEqual([
      { label: 'One', href: '/one', icon: 'people' },
      { label: 'Two', href: 'https://two.test', icon: 'document', external: true },
    ])
  })

  it('an item with no sub-links is a plain link and ignores hideExplore', () => {
    const [item] = toNav({ navigation: { items: [{ label: 'A', href: '/a', hideExplore: true, children: [] }] } }, nav)
    expect(item).toEqual({ label: 'A', href: '/a' })
  })
})

describe('toApply and navStyle', () => {
  it('keeps the standard Apply button unless filled, and never takes an unsafe address', () => {
    expect(toApply(null, applyLink)).toEqual({ label: applyLink.label, href: applyLink.href, external: true })
    expect(toApply({ navigation: { applyLabel: ' Join us ', applyUrl: '/admissions' } }, applyLink)).toEqual({
      label: 'Join us',
      href: '/admissions',
      external: false,
    })
    expect(toApply({ navigation: { applyUrl: 'javascript:alert(1)' } }, applyLink).href).toBe(applyLink.href)
  })

  it('emits no style when no colour is chosen, and only valid colours otherwise', () => {
    expect(navStyle(null)).toBeUndefined()
    expect(navStyle({ navigation: { barColour: '', textColour: 'red', accentColour: '#12' } })).toBeUndefined()
    expect(navStyle({ navigation: { barColour: '#112233', accentColour: '#AABBCC', textColour: 'x' } })).toEqual({
      '--nav-bg': '#112233',
      '--nav-accent': '#aabbcc',
    })
    const withText = navStyle({ navigation: { textColour: '#003b17' } })!
    expect(withText['--nav-text']).toBe('#003b17')
    expect(withText['--nav-hover']).toBe('color-mix(in srgb, #003b17 14%, #fff)')
    expect(navStyle({ navigation: { barColour: '#003b17', textColour: '#ffffff' } })!['--nav-hover']).toBe(
      'color-mix(in srgb, #ffffff 14%, #003b17)',
    )
  })
})

describe('toAlumni', () => {
  const samples = [
    { slug: 's1', name: 'Sample One', department: 'Dept', year: 2025, title: 'Sample thesis', summary: 'S.', abstract: ['A.'], keywords: ['k'], photo: vcPhoto, sample: true },
  ]
  const row = (over: Record<string, unknown> = {}) => ({
    photo: media({ alt: 'A graduate', width: 640, height: 640 }),
    name: ' Ada Khan ',
    title: ' A real thesis ',
    ...over,
  })
  it('keeps the samples when nothing, or nothing usable, is entered', () => {
    expect(toAlumni(null, samples)).toEqual({ heading: '', intro: '', fromCms: false, works: samples })
    expect(toAlumni({ alumni: { works: [] } }, samples).works).toBe(samples)
    expect(toAlumni({ alumni: { works: [row({ photo: 7 }), row({ name: ' ' }), row({ title: null })] } }, samples).fromCms).toBe(false)
  })
  it('replaces the samples with the entered works, in order, without the Sample tag', () => {
    const out = toAlumni({ alumni: { works: [row(), row({ name: 'Bo Ali', department: 'Geology', year: 2023, summary: ' Short. ', link: ' /about ' })] } }, samples)
    expect(out.fromCms).toBe(true)
    expect(out.works.map((c) => c.name)).toEqual(['Ada Khan', 'Bo Ali'])
    expect(out.works.every((c) => c.sample === false)).toBe(true)
    expect(out.works[0]).toMatchObject({ title: 'A real thesis', department: '', year: null, summary: '', abstract: [], keywords: [], photo: { alt: 'A graduate' } })
    expect(out.works[0]!.url).toBeUndefined()
    expect(out.works[1]).toMatchObject({ department: 'Geology', year: 2023, summary: 'Short.', url: '/about' })
  })
  it('gives each work its own page address: the saved slug, else one made from the title, unique', () => {
    const out = toAlumni({ alumni: { works: [row({ slug: 'my-page' }), row({ title: 'Same Title' }), row({ title: 'Same Title' }), row({ slug: 'Bad Slug!', title: 'Third' })] } }, samples)
    expect(out.works.map((w) => w.slug)).toEqual(['my-page', 'same-title', 'same-title-2', 'third'])
  })
  it('takes the abstract paragraphs and keywords in order, dropping empty ones', () => {
    const w = toAlumni({ alumni: { works: [row({ abstract: [{ text: ' One. ' }, { text: ' ' }, { text: 'Two.' }], keywords: [{ word: ' GIS ' }, { word: '' }, { word: 'Swat' }] })] } }, samples).works[0]!
    expect(w.abstract).toEqual(['One.', 'Two.'])
    expect(w.keywords).toEqual(['GIS', 'Swat'])
  })
  it('drops an unsafe link to the full text but keeps the work', () => {
    const c = toAlumni({ alumni: { works: [row({ link: 'javascript:alert(1)' })] } }, samples).works[0]!
    expect(c.name).toBe('Ada Khan')
    expect(c.url).toBeUndefined()
  })
  it('takes the heading and the sentence only when filled', () => {
    expect(toAlumni({ alumni: { heading: ' Graduates ', intro: ' Their work. ' } }, samples)).toMatchObject({ heading: 'Graduates', intro: 'Their work.', fromCms: false })
    expect(toAlumni({ alumni: { heading: '  ', intro: null } }, samples)).toMatchObject({ heading: '', intro: '' })
  })
})
