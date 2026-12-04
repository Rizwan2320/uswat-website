'use client'

import { formatAdminURL } from 'payload/shared'
import { useAuth, useConfig, useField, useTranslation } from '@payloadcms/ui'
import React, { useEffect, useId, useMemo, useState } from 'react'

import {
  PAGE_COLLECTIONS,
  PAGE_KIND,
  PAGE_TITLE_FIELD,
  pageKey,
  pageKeysOf,
  pageOptions,
  pagesValue,
  rowsOfOffices,
  withoutPage,
  withPage,
  type PageRow,
} from '../../governance/assignedPages'

import './index.scss'

const COPY = {
  label: { en: 'Pages they work on', ur: 'جن صفحات پر وہ کام کرتے ہیں' },
  intro: {
    en: 'The pages this contributor may edit as drafts. They cannot publish, and they see no other page than these and their own drafts. Home page content, header and footer are not pages of this kind and cannot be given.',
    ur: 'وہ صفحات جنہیں یہ معاون مسودے کے طور پر بدل سکتا ہے۔ وہ شائع نہیں کر سکتا، اور ان اور اپنے مسودوں کے سوا کوئی صفحہ نہیں دیکھتا۔ ہوم پیج کا مواد، ہیڈر اور فوٹر اس قسم کے صفحات نہیں اور انہیں دیا نہیں جا سکتا۔',
  },
  none: {
    en: 'No page yet. Until you add one, this person can only edit drafts they create themselves.',
    ur: 'ابھی کوئی صفحہ نہیں۔ جب تک آپ ایک نہ دیں، یہ شخص صرف اپنے بنائے مسودے بدل سکتا ہے۔',
  },
  add: { en: 'Add a page', ur: 'صفحہ شامل کریں' },
  choose: { en: 'Choose a page…', ur: 'صفحہ چنیں…' },
  loading: { en: 'Loading pages…', ur: 'صفحات لوڈ ہو رہے ہیں…' },
  failed: {
    en: 'The list of pages could not be loaded. Reload the page to try again.',
    ur: 'صفحات کی فہرست لوڈ نہ ہو سکی۔ دوبارہ کوشش کے لیے صفحہ ری لوڈ کریں۔',
  },
  remove: { en: 'Remove', ur: 'ہٹائیں' },
  gone: { en: 'This page no longer exists', ur: 'یہ صفحہ اب موجود نہیں' },
} as const

type Loaded = { id: number | string; name?: unknown; title?: unknown; governance?: { ownerOffice?: unknown } }

/**
 * "Pages they work on" on a Contributor's account (slice 3bd): a dropdown of every page of the nine page types,
 * grouped by type, and a list of the ones chosen. The stored value is the relationship's own `{ relationTo, value }` rows.
 */
export default function PagePicker({ path }: { path: string }) {
  const { value, setValue } = useField<unknown>({ path })
  const { config } = useConfig()
  const { user } = useAuth()
  // A head of department chooses only among pages of their own offices (slice 3bf); the server refuses the rest.
  const scope = useMemo(() => {
    const u = user as { role?: string; offices?: unknown } | null
    return u?.role === 'approver' && Array.isArray(u.offices) ? (u.offices as string[]) : null
  }, [user])
  const { i18n } = useTranslation()
  const ur = i18n?.language === 'ur'
  const t = (k: keyof typeof COPY) => COPY[k][ur ? 'ur' : 'en']
  const id = useId()

  const [rows, setRows] = useState<PageRow[]>([])
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')

  useEffect(() => {
    let live = true
    Promise.all(
      PAGE_COLLECTIONS.map(async (collection) => {
        const field = PAGE_TITLE_FIELD[collection]
        const url = formatAdminURL({
          apiRoute: config.routes.api,
          path: `/${collection}?limit=500&depth=0&draft=true&select[${field}]=true&select[governance]=true&locale=en&fallback-locale=none`,
        })
        const res = await fetch(url, { credentials: 'include' })
        // A type this person may not read just has no pages to offer; any other failure is a failure.
        if (res.status === 401 || res.status === 403) return []
        if (!res.ok) throw new Error(`${collection} ${res.status}`)
        const docs = ((await res.json()) as { docs?: Loaded[] }).docs ?? []
        return docs.map((d) => ({
          collection,
          id: d.id,
          title: typeof d[field] === 'string' ? (d[field] as string) : '',
          office: typeof d.governance?.ownerOffice === 'string' ? d.governance.ownerOffice : '',
        }))
      }),
    )
      .then((all) => {
        if (!live) return
        setRows(all.flat())
        setState('ready')
      })
      .catch(() => live && setState('failed'))
    return () => {
      live = false
    }
  }, [config.routes.api])

  const chosen = useMemo(() => pageKeysOf(value), [value])
  const options = useMemo(() => pageOptions(rowsOfOffices(rows, scope), chosen), [rows, chosen, scope])
  const groups = [...new Set(options.map((o) => o.group))]
  const titleOf = (key: string) => rows.find((r) => pageKey(r.collection, r.id) === key)

  const commit = (keys: string[]) => setValue(pagesValue(keys))

  return (
    <div className="page-picker" dir={ur ? 'rtl' : 'ltr'} lang={ur ? 'ur' : 'en'}>
      <span className="page-picker__label" id={`${id}-label`}>
        {t('label')}
      </span>
      <p className="page-picker__intro">{t('intro')}</p>

      {chosen.length === 0 ? (
        <p className="page-picker__none">{t('none')}</p>
      ) : (
        <ul className="page-picker__chips" aria-labelledby={`${id}-label`}>
          {chosen.map((key) => {
            const row = titleOf(key)
            return (
              <li key={key} className={`page-picker__chip${row || state !== 'ready' ? '' : ' page-picker__chip--warn'}`}>
                <span>
                  {row ? (
                    <>
                      <strong>{row.title || `#${row.id}`}</strong>{' '}
                      <span className="page-picker__kind">({PAGE_KIND[row.collection]})</span>
                    </>
                  ) : state === 'ready' ? (
                    <>
                      <strong>{key}</strong> — {t('gone')}
                    </>
                  ) : (
                    <strong>{key}</strong>
                  )}
                </span>
                <button
                  type="button"
                  className="page-picker__x"
                  onClick={() => commit(withoutPage(chosen, key))}
                  aria-label={`${t('remove')} ${row?.title ?? key}`}
                >
                  ×
                </button>
              </li>
            )
          })}
        </ul>
      )}

      <div className="page-picker__row">
        <label htmlFor={`${id}-add`}>{t('add')}</label>
        <select
          id={`${id}-add`}
          value=""
          disabled={state !== 'ready'}
          onChange={(e) => {
            if (e.target.value) commit(withPage(chosen, e.target.value))
          }}
        >
          <option value="">{state === 'loading' ? t('loading') : t('choose')}</option>
          {groups.map((g) => (
            <optgroup key={g} label={g}>
              {options
                .filter((o) => o.group === g)
                .map((o) => (
                  <option key={o.key} value={o.key}>
                    {o.title}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </div>
      {state === 'failed' ? <p className="page-picker__none">{t('failed')}</p> : null}
    </div>
  )
}
