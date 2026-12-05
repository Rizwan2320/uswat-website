import { describe, expect, it } from 'vitest'

import { applyDepartmentContent, applyProgrammeContent } from '../../src/site/academics/cmsContent'
import { DEFAULT_HERO_PHOTO, departmentHero, programmeHero } from '../../src/site/academics/heroSpec'
import { departmentProfiles, disciplineProfiles } from '../../src/site/academics/profiles'
import { toProgrammeCard } from '../../src/site/organisation/shape'

/* A head saved a main picture on DCST and a card picture on BS Artificial Intelligence, both published, and the public pages did not change:
   the CMS fields were merged into profile fields the page never drew. The merged page now draws them. */

const dcst = departmentProfiles.find((p) => p.slug === 'dcst')!
const other = departmentProfiles.find((p) => !p.heroBanner)!
const ai = disciplineProfiles.find((p) => p.slug === 'bs-artificial-intelligence')!

// A Media record as the public read returns it at depth 1 (the one the head chose).
const media = { id: 1, url: '/api/media/file/download.jfif', width: 249, height: 148, alt: 'A picture the head chose' }
const picture = { src: media.url, alt: media.alt, width: 249, height: 148 }

describe('a department main picture from the CMS is the banner photograph', () => {
  it('DCST: the photograph is replaced, the words stay the profile’s', () => {
    const merged = applyDepartmentContent(dcst, { id: 111, pageContent: { heroImage: media } })
    const hero = departmentHero(merged)
    expect(hero.photo).toEqual(picture)
    expect(hero.accent).toBe(dcst.heroBanner!.accent)
    expect(hero.line).toBe(dcst.heroBanner!.line)
  })

  it('a department without its own banner: the picture replaces the default campus photograph', () => {
    const merged = applyDepartmentContent(other, { id: 2, pageContent: { heroImage: media } })
    expect(departmentHero(merged).photo).toEqual(picture)
  })

  it.each([
    ['no picture in the record', {}],
    ['a picture id that was not loaded', { heroImage: 1 }],
    ['a picture with no address', { heroImage: { id: 1, width: 10, height: 10 } }],
    ['a picture with no size', { heroImage: { id: 1, url: '/x.jpg' } }],
  ])('%s: the banner is as before', (_name, pageContent) => {
    const merged = applyDepartmentContent(dcst, { id: 111, pageContent })
    expect(departmentHero(merged)).toEqual(departmentHero(dcst))
    const plain = applyDepartmentContent(other, { id: 2, pageContent })
    expect(departmentHero(plain).photo).toEqual(DEFAULT_HERO_PHOTO)
  })
})

describe('a programme main picture from the CMS is its banner photograph', () => {
  it('its own picture first, then the department’s photograph, then the default', () => {
    const merged = applyProgrammeContent(ai, { id: 7, pageContent: { heroImage: media } })
    expect(programmeHero('BS Artificial Intelligence', merged.tagline, dcst, merged.cmsHero).photo).toEqual(picture)
    expect(programmeHero('BS Artificial Intelligence', ai.tagline, dcst).photo).toEqual(dcst.heroBanner!.photo)
    expect(programmeHero('BS Artificial Intelligence', ai.tagline, null).photo).toEqual(DEFAULT_HERO_PHOTO)
  })

  it('a record without a usable picture leaves the page as it was', () => {
    for (const pageContent of [{}, { heroImage: 7 }]) {
      const merged = applyProgrammeContent(ai, { id: 7, pageContent })
      expect(merged.cmsHero).toBeUndefined()
    }
  })
})

describe('a programme card picture from the CMS is on the department page card', () => {
  const record = (pageContent: unknown) => ({ id: 7, name: 'BS Artificial Intelligence', slug: 'bs-artificial-intelligence', department: { id: 111, name: 'DCST' }, pageContent })

  it('carries the record’s card picture', () => {
    expect(toProgrammeCard(record({ tileImage: media }))?.tile).toEqual(picture)
  })

  it('has no tile when the record has none, so the card keeps the profile’s', () => {
    for (const pc of [{}, { tileImage: 1 }, null, undefined]) expect(toProgrammeCard(record(pc))).not.toHaveProperty('tile')
  })
})
