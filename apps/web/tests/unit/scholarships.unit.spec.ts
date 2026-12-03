import { existsSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { nav } from '../../src/site/content/nav'
import { ur } from '../../src/site/content/i18n'
import { downloads } from '../../src/site/offices/profiles/downloads'
import { financialAid } from '../../src/site/offices/profiles/financial-aid'
import { LIST_PAGES } from '../../src/site/sitemap/entries'
import { FORMS, kindOf, NOTICES, OFFICE, OFFICE_RULE, SCHEMES } from '../../src/site/scholarships/data'

describe('kindOf', () => {
  it('labels a scheme only when its own name says so', () => {
    expect(kindOf('University of Merit Scholarship')).toBe('Scholarship')
    expect(kindOf('NBP Students loan Scheme')).toBe('Loan')
    expect(kindOf('Prime Minister’s Fee Reimbursement Scheme')).toBe('Fee reimbursement')
  })
  it('leaves the others unlabelled rather than guessing', () => {
    for (const n of ['Pakistan Bait-ul-Maal', 'KP Zakat Department (MORA)', 'SAFE (Student Advancement Fund Endowment)', 'Professional Education Foundation (PEF)'])
      expect(kindOf(n), n).toBeNull()
  })
})

describe('schemes', () => {
  const listed = financialAid.itemLists!.find((l) => l.title.startsWith('Scholarship categories'))!.items
  it('are exactly the ten the Financial Aid profile lists, in its order and its words', () => {
    expect(SCHEMES.map((s) => s.name)).toEqual(listed)
    expect(SCHEMES).toHaveLength(10)
  })
  it('have unique, address-safe ids', () => {
    const ids = SCHEMES.map((s) => s.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  })
  it('carry the office rule the profile states', () => {
    expect(OFFICE_RULE).toMatch(/cannot apply for another scholarship/)
  })
})

describe('forms', () => {
  const all = downloads.itemLists!.find((l) => l.title.startsWith('Forms, slips'))!.items
  it('are titles from the Downloads profile that name a scholarship or stipend, unchanged', () => {
    expect(FORMS.length).toBeGreaterThan(0)
    for (const f of FORMS) expect(all).toContain(f)
    for (const f of FORMS) expect(f).toMatch(/scholarship|stipend|ehsaas|bait/i)
  })
  it('leave out forms that have nothing to do with aid', () => {
    for (const f of ['Alumni Form', 'Transport Form', 'General Fee Slip 2024']) expect(FORMS).not.toContain(f)
  })
})

describe('notices', () => {
  it('are the two current notices, with the same links as the Admissions menu', () => {
    const menu = nav.find((n) => n.label === 'Admissions')!.children!
    expect(NOTICES.map((n) => n.label)).toEqual(['KPEF Scholarship Scheme 2025-26', 'Student Loan Schemes'])
    for (const n of NOTICES) {
      expect(menu.find((c) => c.label === n.label)?.href).toBe(n.href)
      expect(n.href).toMatch(/^https:\/\/uswat\.edu\.pk\//)
    }
  })
})

describe('office block', () => {
  it('has a source address and a date of reading, as rule 3 asks', () => {
    expect(OFFICE.page).toMatch(/^https:\/\/uswat\.edu\.pk\//)
    expect(OFFICE.verifiedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(OFFICE.sources.length).toBeGreaterThan(0)
  })
  it('shows names and titles only, never an e-mail address or a phone number', () => {
    for (const p of OFFICE.people) {
      expect(Object.keys(p).sort()).toEqual(['name', 'title'])
      expect(JSON.stringify(p)).not.toMatch(/@|\d{5}/)
    }
  })
})

describe('nothing invented', () => {
  it('no scheme, form or rule text carries an amount, a percentage or a deadline of ours', () => {
    const text = [...SCHEMES.map((s) => s.name), OFFICE_RULE].join(' ')
    expect(text).not.toMatch(/Rs\.?\s*\d|PKR|\d+\s*%|deadline|last date/i)
  })
})

describe('wiring', () => {
  it('has the Admissions menu entry, the sitemap entry and the route', () => {
    const menu = nav.find((n) => n.label === 'Admissions')!.children!
    expect(menu.find((c) => c.href === '/admissions/scholarships')).toBeTruthy()
    expect(LIST_PAGES).toContain('/admissions/scholarships')
    expect(existsSync(join(__dirname, '../../src/app/(site)/(cms)/admissions/scholarships/page.tsx'))).toBe(true)
  })
  it('has an Urdu string for the page chrome', () => {
    for (const k of ['Scholarships and Aid', 'Current notices', 'Ask the office', 'Scholarship', 'Loan', 'Fee reimbursement', 'What the university has not published']) expect(ur[k], k).toBeTruthy()
  })
})
