import { describe, expect, it } from 'vitest'

import { generateMeta } from '@/utilities/generateMeta'

/* Public CMS pages must carry the university's name, never the Payload template's (A4-z37). */
describe('generateMeta', () => {
  it('uses the site name when the page has no meta title', async () => {
    const m = await generateMeta({ doc: null })
    expect(m.title).toEqual({ absolute: 'University of Swat' })
    expect(m.openGraph?.title).toBe('University of Swat')
    expect(JSON.stringify(m)).not.toMatch(/payload/i)
  })

  it('uses the page title, which the layout template follows with the site name', async () => {
    const m = await generateMeta({ doc: { meta: { title: 'Admissions' } } as never })
    expect(m.title).toBe('Admissions')
    expect(m.openGraph?.title).toBe('Admissions | University of Swat')
    expect(m.openGraph).toMatchObject({ siteName: 'University of Swat' })
  })

  it('treats a blank title as no title', async () => {
    const m = await generateMeta({ doc: { meta: { title: '   ' } } as never })
    expect(m.title).toEqual({ absolute: 'University of Swat' })
  })
})
