'use client'

import { useAllFormFields, useAuth, useConfig, useDocumentInfo, useForm, useTranslation } from '@payloadcms/ui'
import { formatAdminURL } from 'payload/shared'
import { useSearchParams } from 'next/navigation'
import React, { useEffect, useMemo, useRef, useState } from 'react'

import {
  coordinatorAccount,
  coordinatorChoices,
  describeAccount,
  headAccount,
  headChoices,
  headFromChoice,
  parseFor,
  programmesOfOffices,
  type Choice,
  type DepartmentRef,
  type OfficeRef,
  type ProgrammeRef,
} from '../../governance/accounts'

import './index.scss'

/**
 * The top of the account form (slice 3av): says which page this account opens, in plain words, before anyone
 * saves. A "Create head account" or "Create coordinator account" button on the dashboard opens this form with
 * `?for=head:ID` or `?for=coordinator:ID`; the role, office and programme are filled in from that, and can still
 * be changed below. It stores nothing itself (a `ui` field). The limits are enforced on the server.
 */

const COPY = {
  stepsTitle: { en: 'To add this person', ur: 'اس فرد کو شامل کرنے کے لیے' },
  step1: { en: 'Enter their name, email and a first password.', ur: 'ان کا نام، ای میل اور ابتدائی پاس ورڈ لکھیں۔' },
  step2: { en: 'Press Save.', ur: 'محفوظ کریں دبائیں۔' },
  step3: {
    en: 'Tell them the password yourself. They can change it from their own account at the top right.',
    ur: 'پاس ورڈ انہیں خود بتائیں۔ وہ اوپر دائیں اپنے اکاؤنٹ سے اسے بدل سکتے ہیں۔',
  },
  opens: { en: 'This account opens:', ur: 'یہ اکاؤنٹ یہ صفحہ کھولتا ہے:' },
  opensNothing: {
    en: 'This account opens no department or programme page.',
    ur: 'یہ اکاؤنٹ کوئی شعبہ یا پروگرام کا صفحہ نہیں کھولتا۔',
  },
  opensChosen: {
    en: 'A contributor opens only the pages chosen below.',
    ur: 'معاون صرف نیچے چنے گئے صفحات کھولتا ہے۔',
  },
  loading: { en: 'Reading departments and programmes…', ur: 'شعبے اور پروگرام پڑھے جا رہے ہیں…' },
  failed: {
    en: 'The list of departments could not be read. You can still save the account.',
    ur: 'شعبوں کی فہرست نہیں پڑھی جا سکی۔ آپ پھر بھی اکاؤنٹ محفوظ کر سکتے ہیں۔',
  },
  notFound: {
    en: 'That department or programme was not found. Choose the role and office below.',
    ur: 'وہ شعبہ یا پروگرام نہیں ملا۔ نیچے کردار اور دفتر چنیں۔',
  },
  creatingHead: { en: 'Creating the head account for', ur: 'سربراہ کا اکاؤنٹ بن رہا ہے برائے' },
  chooseHead: {
    en: 'Which department or office does this person lead?',
    ur: 'یہ شخص کس شعبے یا دفتر کا سربراہ ہے؟',
  },
  chooseHeadNone: { en: 'Choose a department or office…', ur: 'شعبہ یا دفتر چنیں…' },
  chooseCoordinator: {
    en: 'Which programme does this person coordinate?',
    ur: 'یہ شخص کس پروگرام کا کوآرڈینیٹر ہے؟',
  },
  chooseCoordinatorNone: { en: 'Choose a programme…', ur: 'پروگرام چنیں…' },
  contributorNote: {
    en: 'A contributor edits drafts only. Choose the pages they work on under "Pages they work on" below.',
    ur: 'معاون صرف مسودے بدلتا ہے۔ نیچے "جن صفحات پر وہ کام کرتے ہیں" میں اس کے صفحات چنیں۔',
  },
  creatingContributor: { en: 'Creating a contributor account', ur: 'معاون کا اکاؤنٹ بن رہا ہے' },
  sharedOffice: {
    en: 'Other pages share this office, so this account will open all of them:',
    ur: 'کچھ اور صفحات بھی یہی دفتر رکھتے ہیں، اس لیے یہ اکاؤنٹ ان سب کو کھولے گا:',
  },
  creatingCoordinator: { en: 'Creating the coordinator account for', ur: 'کوآرڈینیٹر کا اکاؤنٹ بن رہا ہے برائے' },
  fromDashboard: {
    en: 'Easier: start from the list on your dashboard. Its buttons open this form already set for the right department or programme.',
    ur: 'آسان طریقہ: اپنے ڈیش بورڈ کی فہرست سے شروع کریں۔ اس کے بٹن یہ فارم صحیح شعبے یا پروگرام کے لیے تیار کھولتے ہیں۔',
  },
} as const

type Loaded = {
  id: number | string
  name?: unknown
  department?: unknown
  governance?: { ownerOffice?: unknown }
}

const SELECT = 'select[name]=true&select[governance]=true&locale=en&fallback-locale=none'

export default function AccountFor() {
  const { config } = useConfig()
  const { i18n } = useTranslation()
  const ur = i18n?.language === 'ur'
  const t = (k: keyof typeof COPY) => COPY[k][ur ? 'ur' : 'en']
  const { id } = useDocumentInfo()
  const { user } = useAuth()
  // A head of department sees only their own department's programmes (slice 3bf); a platform admin sees all.
  const headOffices = useMemo(() => {
    const u = user as { role?: string; offices?: unknown } | null
    return u?.role === 'approver' && Array.isArray(u.offices) ? (u.offices as string[]) : null
  }, [user])
  const { dispatchFields, setModified } = useForm()
  const [fields] = useAllFormFields()
  const params = useSearchParams()
  const wanted = useMemo(() => parseFor(params?.get('for')), [params])

  const [departments, setDepartments] = useState<DepartmentRef[]>([])
  const [programmes, setProgrammes] = useState<ProgrammeRef[]>([])
  const [offices, setOffices] = useState<OfficeRef[]>([])
  const [picked, setPicked] = useState('')
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const applied = useRef(false)
  const adminRoute = config.routes.admin

  useEffect(() => {
    let live = true
    const get = async (path: `/${string}`): Promise<Loaded[]> => {
      const url = formatAdminURL({ apiRoute: config.routes.api, path })
      const res = await fetch(url, { credentials: 'include' })
      if (!res.ok) throw new Error(String(res.status))
      return ((await res.json()) as { docs?: Loaded[] }).docs ?? []
    }
    Promise.all([
      get(`/departments?limit=500&depth=0&draft=true&${SELECT}`),
      get(`/departments?limit=500&depth=0&where[_status][equals]=published&select[name]=true&locale=en&fallback-locale=none`),
      get(`/programmes?limit=2000&depth=0&draft=true&select[department]=true&${SELECT}`),
      // Central offices (Registrar, Finance ...). A person who cannot read them just gets no such group.
      get(`/offices?limit=500&depth=0&draft=true&${SELECT}`).catch(() => [] as Loaded[]),
    ])
      .then(([d, live2, p, o]) => {
        if (!live) return
        const published = new Set(live2.map((x) => String(x.id)))
        setDepartments(
          d.map((x) => ({
            id: x.id,
            name: typeof x.name === 'string' ? x.name : `#${x.id}`,
            office: typeof x.governance?.ownerOffice === 'string' ? x.governance.ownerOffice : '',
            published: published.has(String(x.id)),
          })),
        )
        setProgrammes(
          p.map((x) => ({
            id: x.id,
            name: typeof x.name === 'string' ? x.name : `#${x.id}`,
            departmentId:
              typeof x.department === 'object' && x.department !== null
                ? ((x.department as { id?: number | string }).id ?? null)
                : ((x.department as number | string | null | undefined) ?? null),
            office: typeof x.governance?.ownerOffice === 'string' ? x.governance.ownerOffice : '',
          })),
        )
        setOffices(
          o.map((x) => ({
            id: x.id,
            name: typeof x.name === 'string' ? x.name : `#${x.id}`,
            office: typeof x.governance?.ownerOffice === 'string' ? x.governance.ownerOffice : '',
          })),
        )
        setState('ready')
      })
      .catch(() => live && setState('failed'))
    return () => {
      live = false
    }
  }, [config.routes.api])

  // Fill in the form once, on a new account opened from a "Create ..." button or an Accounts menu link.
  useEffect(() => {
    if (applied.current || id || !wanted || state !== 'ready') return
    applied.current = true
    const set = (path: string, value: unknown) =>
      dispatchFields({ type: 'UPDATE', path, value, valid: true, errorMessage: undefined })
    if (wanted.kind === 'contributor') {
      set('role', 'contributor')
      // A head with one office gives the contributor that office; with several, they choose below.
      set('offices', headOffices !== null && headOffices.length === 1 ? headOffices : [])
      set('programmes', [])
    } else if (wanted.id === null) {
      // From the menu: only the role is known; the dropdown below chooses the page.
      set('role', wanted.kind === 'head' ? 'approver' : 'editor')
    } else if (wanted.kind === 'head') {
      const dept = departments.find((d) => String(d.id) === wanted.id)
      if (!dept) return
      const a = headAccount(dept)
      set('role', a.role)
      set('offices', a.offices)
      set('programmes', [])
    } else {
      const prog = programmes.find((p) => String(p.id) === wanted.id)
      if (!prog) return
      const a = coordinatorAccount(prog)
      set('role', a.role)
      set('offices', a.offices)
      set('programmes', a.programmes)
    }
    setModified(true)
  }, [id, wanted, state, departments, programmes, headOffices, dispatchFields, setModified])

  const headOptions = useMemo(() => headChoices(departments, offices), [departments, offices])
  const coordinatorOptions = useMemo(
    () => coordinatorChoices(programmesOfOffices(programmes, headOffices), departments),
    [programmes, departments, headOffices],
  )

  const choose = (value: string) => {
    setPicked(value)
    if (!value) return
    const set = (path: string, v: unknown) =>
      dispatchFields({ type: 'UPDATE', path, value: v, valid: true, errorMessage: undefined })
    if (wanted?.kind === 'head') {
      const a = headFromChoice(value, departments, offices)
      if (!a) return
      set('role', a.role)
      set('offices', a.offices)
      set('programmes', [])
    } else if (wanted?.kind === 'coordinator') {
      const prog = programmes.find((p) => String(p.id) === value)
      if (!prog) return
      const a = coordinatorAccount(prog)
      set('role', a.role)
      set('offices', a.offices)
      set('programmes', a.programmes)
    }
    setModified(true)
  }

  // Pages other than the chosen one that hold the same office word: a head account opens all of them.
  const wantedKind = wanted?.kind
  const officesValue = fields?.offices?.value
  const sharing = useMemo(() => {
    if (wantedKind !== 'head') return [] as string[]
    const offs = Array.isArray(officesValue) ? (officesValue as string[]) : []
    return [...departments, ...offices]
      .filter((x) => offs.includes(x.office.trim().replace(/\s+/g, ' ').toLowerCase()))
      .map((x) => x.name)
  }, [wantedKind, officesValue, departments, offices])

  const target = useMemo(
    () =>
      describeAccount(
        {
          role: fields?.role?.value,
          offices: fields?.offices?.value,
          programmes: fields?.programmes?.value,
        },
        departments,
        programmes,
      ),
    [fields?.role?.value, fields?.offices?.value, fields?.programmes?.value, departments, programmes],
  )

  const creating = !id
  // A `for` address pointing at nothing (deleted, or not readable by this person): say so, do not guess.
  const missing =
    creating && state === 'ready' && wanted !== null && wanted.id !== null && forNameOf(wanted) === undefined
  function forNameOf(w: NonNullable<typeof wanted>): string | undefined {
    if (w.id === null) return undefined
    return w.kind === 'head'
      ? departments.find((d) => String(d.id) === w.id)?.name
      : programmes.find((p) => String(p.id) === w.id)?.name
  }
  const forName = wanted ? forNameOf(wanted) : undefined

  return (
    <section className="account-for" aria-label={ur ? 'یہ اکاؤنٹ کس کے لیے ہے' : 'Who this account is for'} dir={ur ? 'rtl' : 'ltr'}>
      {creating && wanted && forName ? (
        <p className="account-for__creating">
          {t(wanted.kind === 'head' ? 'creatingHead' : 'creatingCoordinator')} <strong>{forName}</strong>
        </p>
      ) : null}
      {creating && wanted?.kind === 'contributor' ? (
        <p className="account-for__creating">
          {t('creatingContributor')}. {t('contributorNote')}
        </p>
      ) : null}
      {creating && state === 'ready' && wanted && wanted.kind !== 'contributor' && wanted.id === null ? (
        <PageChooser
          label={t(wanted.kind === 'head' ? 'chooseHead' : 'chooseCoordinator')}
          placeholder={t(wanted.kind === 'head' ? 'chooseHeadNone' : 'chooseCoordinatorNone')}
          choices={wanted.kind === 'head' ? headOptions : coordinatorOptions}
          value={picked}
          onChange={choose}
        />
      ) : null}
      {wantedKind === 'head' && sharing.length > 1 ? (
        <p className="account-for__problem" role="status">
          {t('sharedOffice')} {sharing.join(', ')}.
        </p>
      ) : null}
      {missing ? <p className="account-for__problem">{t('notFound')}</p> : null}
      {state === 'loading' ? <p className="account-for__meta">{t('loading')}</p> : null}
      {state === 'failed' ? <p className="account-for__problem">{t('failed')}</p> : null}
      {state === 'ready' ? (
        <>
          <p className="account-for__title">
            <span className="account-for__kind">{target.title}</span>
          </p>
          <p className="account-for__opens">
            {target.opens.length > 0 ? (
              <>
                {t('opens')}{' '}
                {target.opens.map((o, i) => (
                  <React.Fragment key={`${o.collection}-${o.id}`}>
                    {i > 0 ? ', ' : null}
                    <a href={`${adminRoute}/collections/${o.collection}/${o.id}`}>{o.name}</a>
                  </React.Fragment>
                ))}
              </>
            ) : fields?.role?.value === 'contributor' ? (
              t('opensChosen')
            ) : (
              t('opensNothing')
            )}
          </p>
          {target.problems.length > 0 ? (
            <ul className="account-for__problems" role="status">
              {target.problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          ) : null}
        </>
      ) : null}
      {creating ? (
        <>
          <p className="account-for__steps-title">{t('stepsTitle')}</p>
          <ol className="account-for__steps">
            <li>{t('step1')}</li>
            <li>{t('step2')}</li>
            <li>{t('step3')}</li>
          </ol>
          {!wanted ? <p className="account-for__meta">{t('fromDashboard')}</p> : null}
        </>
      ) : null}
    </section>
  )
}

/** One dropdown with group headings (department names, "Offices" ...). */
function PageChooser({
  label,
  placeholder,
  choices,
  value,
  onChange,
}: {
  label: string
  placeholder: string
  choices: Choice[]
  value: string
  onChange: (v: string) => void
}) {
  const groups = [...new Set(choices.map((c) => c.group))]
  const sid = React.useId()
  return (
    <div className="account-for__chooser">
      <label htmlFor={sid} className="account-for__chooser-label">
        {label}
      </label>
      <select id={sid} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{placeholder}</option>
        {groups.map((g) => (
          <optgroup key={g} label={g}>
            {choices
              .filter((c) => c.group === g)
              .map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
          </optgroup>
        ))}
      </select>
    </div>
  )
}
