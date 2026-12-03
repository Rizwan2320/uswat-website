import { describe, expect, it } from 'vitest'

import { countsFor, fileTags, filterDownloads, type DownloadList } from '../../src/site/offices/downloadsFilter'
import { downloads } from '../../src/site/offices/profiles/downloads'

const lists: DownloadList[] = [
  { title: 'Statutes', short: 'S', items: ['University Statutes 2025', 'Library Rules (57th Meeting)', 'Revised Schedule of fee Approved by syndicate'] },
  { title: 'Forms', short: 'F', items: ['Admission Cancellation Form', 'General Fee Slip 2024', 'HBL Bank Deposit Slip for Main Campus PDF', 'HBL-Bank-Deposit-Slip-for-Main-Campus-MS-Word'] },
  { title: 'Manuals', short: 'M', items: ['Students Portal Manual (LMS)'] },
]

describe('fileTags', () => {
  it('tags a title only when it says PDF or Word itself', () => {
    expect(fileTags('Employment-Form-BPS-17 (PDF)')).toEqual(['PDF'])
    expect(fileTags('Employment-Form-BPS-17 (MS WORD)')).toEqual(['Word'])
    expect(fileTags('HBL-Bank-Deposit-Slip-for-Main-Campus-MS-Word')).toEqual(['Word'])
    expect(fileTags('HBL Bank Deposit Slip for Women Campus PDF')).toEqual(['PDF'])
  })
  it('does not guess from other words', () => {
    expect(fileTags('Credit Transfer Form')).toEqual([])
    expect(fileTags('Student Portal')).toEqual([])
    expect(fileTags('Wordsworth reading list')).toEqual([])
    expect(fileTags('Downloadable and Searchable')).toEqual([])
  })
})

describe('filterDownloads', () => {
  it('shows everything for an empty query, grouped', () => {
    const s = filterDownloads(lists, '', null)
    expect(s.map((g) => g.items.length)).toEqual([3, 4, 1])
    expect(s[0].total).toBe(3)
  })
  it('keeps titles holding every word, in any order, ignoring case', () => {
    expect(filterDownloads(lists, 'FEE slip', null).flatMap((g) => g.items.map((i) => i.title))).toEqual(['General Fee Slip 2024'])
    expect(filterDownloads(lists, 'slip fee', null)).toHaveLength(1)
  })
  it('drops a group with nothing left and keeps the others', () => {
    const s = filterDownloads(lists, 'fee', null)
    expect(s.map((g) => g.list.title)).toEqual(['Statutes', 'Forms'])
  })
  it('narrows to one group', () => {
    expect(filterDownloads(lists, '', 1).map((g) => g.list.title)).toEqual(['Forms'])
    expect(filterDownloads(lists, 'manual', 1)).toEqual([])
  })
  it('carries the file tags', () => {
    const forms = filterDownloads(lists, 'deposit', 1)[0].items
    expect(forms.map((i) => i.tags)).toEqual([['PDF'], ['Word']])
  })
  it('returns nothing for a word that is not there', () => {
    expect(filterDownloads(lists, 'zzzz', null)).toEqual([])
  })
  it('matches Urdu titles typed with Arabic letters', () => {
    const u: DownloadList[] = [{ title: 'U', items: ['داخلہ فارم', 'Library Rules'] }]
    expect(filterDownloads(u, 'داخله', null)[0].items.map((i) => i.title)).toEqual(['داخلہ فارم'])
  })
  it('treats markup as plain text', () => {
    expect(filterDownloads(lists, '<script>', null)).toEqual([])
  })
})

describe('countsFor', () => {
  it('counts each list for the query, ignoring the group choice', () => {
    expect(countsFor(lists, '')).toEqual([3, 4, 1])
    expect(countsFor(lists, 'fee')).toEqual([1, 1, 0])
  })
})

describe('the real downloads profile', () => {
  const l = downloads.itemLists ?? []
  it('turns the centre on and gives every list a short name and an official page', () => {
    expect(downloads.searchableLists).toBe(true)
    expect(l).toHaveLength(4)
    for (const x of l) {
      expect(x.short).toBeTruthy()
      expect(x.href).toMatch(/^https:\/\/uswat\.edu\.pk\//)
    }
  })
  it('keeps the counts the page states', () => {
    const stats = downloads.stats ?? []
    expect(l.map((x) => x.items.length)).toEqual(stats.map((s) => Number(s.value)))
  })
  it('finds the fee slips in the real titles', () => {
    const hits = filterDownloads(l, 'fee slip', null).flatMap((g) => g.items.map((i) => i.title))
    expect(hits).toContain('General Fee Slip 2024')
  })
})
