import { describe, expect, it } from 'vitest'

import { findQuickLinks, quickLinks } from '../../src/site/search/directory'
import { editDistance, fold, queryWords, typoAllowance } from '../../src/site/search/normalize'
import { highlight, rank, type Row } from '../../src/site/search/rank'
import { parseSearchParams, searchHref } from '../../src/site/search/shape'

const row = (id: number, type: string, title: string, description: string | null = null, slug = `s${id}`): Row => ({
  id,
  type,
  href: `/${type}/${slug}`,
  title,
  description,
  slug,
})

describe('fold', () => {
  it('lower-cases, collapses spaces and trims', () => {
    expect(fold('  Fee   NOTICE ')).toBe('fee notice')
  })
  it('folds Arabic-keyboard letters to the Urdu form', () => {
    expect(fold('داخلہ')).toBe(fold('داخله')) // Arabic heh typed for Urdu heh
    expect(fold('کتاب')).toBe(fold('كتاب')) // Arabic kaf
    expect(fold('پاکستانی')).toBe(fold('پاكستاني')) // Arabic kaf and yeh
  })
  it('drops vowel marks, tatweel and invisible joiners', () => {
    expect(fold('تَعلِیم')).toBe(fold('تعلیم'))
    expect(fold('تعـلیم')).toBe(fold('تعلیم'))
    expect(fold('ب‍ا')).toBe(fold('با'))
  })
  it('turns Arabic-Indic and Persian digits into 0-9', () => {
    expect(fold('٢٠٢٦')).toBe('2026')
    expect(fold('۲۰۲۶')).toBe('2026')
  })
})

describe('queryWords', () => {
  it('splits on spaces and punctuation, drops repeats, keeps at most 8', () => {
    expect(queryWords('Fee, fee; Notice-2026')).toEqual(['fee', 'notice', '2026'])
    expect(queryWords('a b c d e f g h i j')).toHaveLength(8)
    expect(queryWords('   ')).toEqual([])
  })
  it('splits on the Urdu comma and full stop', () => {
    expect(queryWords('داخلہ،فیس۔')).toEqual([fold('داخلہ'), fold('فیس')])
  })
})

describe('editDistance', () => {
  it('counts insert, delete, change and swap of neighbours as one slip', () => {
    expect(editDistance('admissions', 'admisions', 2)).toBe(1)
    expect(editDistance('notice', 'notcie', 2)).toBe(1)
    expect(editDistance('fee', 'fees', 2)).toBe(1)
    expect(editDistance('fee', 'tuition', 2)).toBe(3) // max + 1
  })
  it('allows no slips in short words, one in medium and two in long', () => {
    expect([typoAllowance(3), typoAllowance(4), typoAllowance(7), typoAllowance(8)]).toEqual([0, 1, 1, 2])
  })
})

describe('rank', () => {
  const rows = [
    row(1, 'notices', 'Notice for fee payment', 'Last date of the spring fee'),
    row(2, 'posts', 'Fee structure announced', null),
    row(3, 'notices', 'Admissions open', 'Fee details are in the prospectus'),
    row(4, 'events', 'Convocation', 'Held on campus'),
    row(5, 'tenders', 'Printing of fee vouchers', null),
  ]
  it('finds every word in any order', () => {
    expect(rank(rows, 'fee notice').rows.map((r) => r.id)).toEqual([1])
    expect(rank(rows, 'payment fee').rows.map((r) => r.id)).toEqual([1])
  })
  it('puts a title word before a summary-only match', () => {
    const ids = rank(rows, 'fee').rows.map((r) => r.id)
    expect(ids.indexOf(3)).toBe(ids.length - 1) // only in the summary
    expect(new Set(ids)).toEqual(new Set([1, 2, 3, 5]))
  })
  it('puts the whole word before a start of a word, before a part of a word', () => {
    const r = [row(1, 'pages', 'Preparation'), row(2, 'pages', 'Prep guide'), row(3, 'pages', 'Unprepared')]
    expect(rank(r, 'prep').rows.map((x) => x.id)).toEqual([2, 1, 3])
  })
  it('ignores case and Urdu letter variants', () => {
    const r = [row(1, 'notices', 'داخلہ کا اعلان'), row(2, 'notices', 'Convocation')]
    expect(rank(r, 'داخله').rows.map((x) => x.id)).toEqual([1])
    expect(rank(r, 'CONVOCATION').rows.map((x) => x.id)).toEqual([2])
  })
  it('forgives small slips only when nothing matches exactly, and says so', () => {
    const slip = rank(rows, 'admisions')
    expect(slip.fuzzy).toBe(true)
    expect(slip.rows.map((r) => r.id)).toEqual([3])
    expect(rank(rows, 'admissions').fuzzy).toBe(false)
  })
  it('does not forgive slips in short words', () => {
    expect(rank(rows, 'fez').rows).toEqual([])
  })
  it('returns nothing for an empty query and for a word that is not there', () => {
    expect(rank(rows, '   ').rows).toEqual([])
    expect(rank(rows, 'zzzzzz').rows).toEqual([])
  })
  it('filters by collection', () => {
    expect(rank(rows, 'fee', 'notices').rows.map((r) => r.id)).toEqual([1, 3])
  })
  it('finds a record by its address when the words are only there', () => {
    const r = [row(1, 'pages', 'Welcome', null, 'scholarship-rules')]
    expect(rank(r, 'scholarship').rows).toHaveLength(1)
  })
  it('breaks ties by title', () => {
    const r = [row(1, 'pages', 'Beta fee'), row(2, 'pages', 'Alpha fee')]
    expect(rank(r, 'fee').rows.map((x) => x.id)).toEqual([2, 1])
  })
})

describe('highlight', () => {
  const joined = (p: { text: string; mark: boolean }[]) => p.map((x) => x.text).join('')
  it('marks each matched word in the original spelling', () => {
    const p = highlight('Notice for Fee payment', ['fee'])
    expect(p.filter((x) => x.mark).map((x) => x.text)).toEqual(['Fee'])
    expect(joined(p)).toBe('Notice for Fee payment')
  })
  it('marks every place a word occurs', () => {
    expect(highlight('fee and Fee', ['fee']).filter((x) => x.mark)).toHaveLength(2)
  })
  it('marks Urdu text matched through letter variants and keeps vowel marks inside the mark', () => {
    const text = 'تَعلِیم کا اعلان'
    const p = highlight(text, [fold('تعلیم')])
    expect(joined(p)).toBe(text.normalize('NFKC'))
    expect(p.find((x) => x.mark)?.text).toBe('تَعلِیم')
  })
  it('marks nothing when no word is there', () => {
    expect(highlight('Convocation', ['fee'])).toEqual([{ text: 'Convocation', mark: false }])
    expect(highlight('', ['fee'])).toEqual([])
  })
  it('shows markup characters as plain text, never parsed', () => {
    const p = highlight('<b>fee</b>', ['fee'])
    expect(joined(p)).toBe('<b>fee</b>')
  })
})

describe('quick links', () => {
  it('lists each menu address once, without the home page', () => {
    const l = quickLinks()
    expect(new Set(l.map((x) => x.href)).size).toBe(l.length)
    expect(l.some((x) => x.href === '/')).toBe(false)
  })
  it('finds a menu entry by its English name', () => {
    expect(findQuickLinks('admissions').map((l) => l.label)).toContain('Admissions Overview')
    expect(findQuickLinks('merit').map((l) => l.href)).toContain('/admissions/merit-lists')
  })
  it('finds a menu entry by the Urdu name the site already has', () => {
    expect(findQuickLinks('داخلے').map((l) => l.label)).toContain('Admissions')
    expect(findQuickLinks('تحقیق').map((l) => l.label)).toContain('Research')
  })
  it('needs every word in the same name', () => {
    expect(findQuickLinks('merit research')).toEqual([])
  })
  it('returns nothing for an empty query and at most the limit', () => {
    expect(findQuickLinks('')).toEqual([])
    expect(findQuickLinks('a', 3).length).toBeLessThanOrEqual(3)
  })
})

describe('type filter in the address', () => {
  it('accepts only the known values', () => {
    expect(parseSearchParams({ q: 'x', type: 'news' }).type).toBe('news')
    expect(parseSearchParams({ q: 'x', type: 'users' }).type).toBeUndefined()
    expect(parseSearchParams({ q: 'x', type: 'people' }).type).toBe('people')
    expect(parseSearchParams({ q: 'x', type: '__proto__' }).type).toBeUndefined()
    expect(parseSearchParams({ q: 'x', type: ['jobs', 'news'] }).type).toBe('jobs')
  })
  it('keeps the filter in the page address', () => {
    expect(searchHref({ q: 'fee', page: 2, type: 'notices' })).toBe('/search?q=fee&type=notices&page=2')
    expect(searchHref({ q: 'fee', page: 1 })).toBe('/search?q=fee')
  })
})
