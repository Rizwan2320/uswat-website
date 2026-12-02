import { describe, expect, it } from 'vitest'

import {
  MENU_BOOT,
  MENU_KEY,
  menuHidden,
  parentPath,
  showBack,
  TOP_BAR_COPY,
} from '../../src/admin/TopBar/rules'

const ADMIN = '/admin'

describe('top bar (slice 3ap)', () => {
  it('shows Back on a Create screen, a list, an edit screen and a nested screen', () => {
    for (const p of [
      '/admin/collections/forms/create',
      '/admin/collections/forms',
      '/admin/collections/forms/12',
      '/admin/collections/forms/12/versions',
      '/admin/account',
    ])
      expect(showBack(p, ADMIN)).toBe(true)
  })

  it('does not show Back on the dashboard or on a sign-in screen', () => {
    for (const p of [
      '/admin',
      '/admin/',
      '/admin/login',
      '/admin/logout',
      '/admin/forgot',
      '/admin/reset/abc',
      '/admin/create-first-user',
      '/admin/unauthorized',
    ])
      expect(showBack(p, ADMIN)).toBe(false)
  })

  it('does not show Back outside the admin', () => {
    expect(showBack('/academics/departments', ADMIN)).toBe(false)
    expect(showBack('/administrator', ADMIN)).toBe(false)
  })

  it('goes one level up, never above the dashboard', () => {
    expect(parentPath('/admin/collections/forms/create', ADMIN)).toBe('/admin/collections/forms')
    expect(parentPath('/admin/collections/forms', ADMIN)).toBe('/admin')
    expect(parentPath('/admin/globals/header', ADMIN)).toBe('/admin')
    expect(parentPath('/admin/collections/forms/12', ADMIN)).toBe('/admin/collections/forms')
    expect(parentPath('/admin/collections/forms/12/versions', ADMIN)).toBe('/admin/collections/forms/12')
    expect(parentPath('/admin/account', ADMIN)).toBe('/admin')
    expect(parentPath('/admin', ADMIN)).toBe('/admin')
    expect(parentPath('/elsewhere', ADMIN)).toBe('/admin')
  })

  it('works with an admin route that is not /admin', () => {
    expect(showBack('/cms/collections/forms', '/cms')).toBe(true)
    expect(showBack('/cms', '/cms')).toBe(false)
    expect(parentPath('/cms/collections/forms', '/cms')).toBe('/cms')
  })

  it('every label has English and Urdu', () => {
    for (const v of Object.values(TOP_BAR_COPY)) {
      expect(v.en.length).toBeGreaterThan(0)
      expect(v.ur.length).toBeGreaterThan(0)
    }
  })
})

describe('side menu choice (slice 3bb)', () => {
  it('keeps the menu hidden only when the saved choice says hidden', () => {
    expect(menuHidden('hidden')).toBe(true)
    expect(menuHidden('shown')).toBe(false)
    expect(menuHidden(null)).toBe(false)
    expect(menuHidden(undefined)).toBe(false)
    expect(menuHidden('')).toBe(false)
    expect(menuHidden('HIDDEN')).toBe(false)
  })

  it('has English and Urdu words for both button states', () => {
    for (const k of ['hideMenu', 'showMenu'] as const) {
      expect(TOP_BAR_COPY[k].en.length).toBeGreaterThan(0)
      expect(TOP_BAR_COPY[k].ur.length).toBeGreaterThan(0)
    }
  })

  it('the boot line reads one key, writes one attribute, and cannot throw', () => {
    expect(MENU_BOOT).toContain(MENU_KEY)
    expect(MENU_BOOT).toContain('dataset.adminMenu')
    expect(MENU_BOOT.startsWith('try{')).toBe(true)
    expect(MENU_BOOT.endsWith('catch(e){}')).toBe(true)
    // runs against a fake page, with storage saying hidden, shown, nothing and a failure
    const run = (value: string | null | 'throw') => {
      const doc = { documentElement: { dataset: {} as Record<string, string> } }
      const storage = {
        getItem: () => {
          if (value === 'throw') throw new Error('blocked')
          return value
        },
      }
      new Function('document', 'localStorage', MENU_BOOT)(doc, storage)
      return doc.documentElement.dataset.adminMenu
    }
    expect(run('hidden')).toBe('hidden')
    expect(run('shown')).toBe('shown')
    expect(run(null)).toBe('shown')
    expect(run('throw')).toBeUndefined()
  })
})
