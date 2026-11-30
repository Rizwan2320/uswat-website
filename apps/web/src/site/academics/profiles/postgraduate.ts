/* The postgraduate degrees (MS, MSc, MPhil, PhD, the MBA and a diploma) that a department's page names. FROM THE UNIVERSITY'S DEPARTMENT PAGES, the same ones each department
   profile cites (read 2026-11-27; saved copies dated 2026-11-06). A status is the page's own word: `listed` when the page lists the degree, `in-preparation` when the page
   says so (Economics and Development Studies), `planned` when the page calls it intended, planned or an aim (the Physics MS and MPhil, the Education PhD, the Tourism and
   Hospitality MPhil and PhD). No page gives a course list, fee, seat number or intake date for any of them, so none is shown here. The entry rules that a page does state
   stay in the department's own questions.
   An entry with a `programme` slug has a programme page of its own: the department page shows it as a programme card and this list links to it. */

export type PgStatus = 'listed' | 'in-preparation' | 'planned'

export type PgItem = {
  /** The badge: MS, MSc, MPhil, PhD, MS/MPhil, MBA, EMBA, PG Diploma or Pathway. */
  level: string
  name: string
  status: PgStatus
  /** One short sentence that the page supports. */
  note?: string
  /** The slug of a programme page, when there is one. */
  programme?: string
}

export const PG_STATUS_LABEL: Record<PgStatus, string> = {
  listed: 'Listed on the department’s page',
  'in-preparation': 'In preparation',
  planned: 'Planned, not yet offered',
}

/** Keyed by department slug. */
export const POSTGRADUATE: Record<string, PgItem[]> = {
  'biotechnology-genetics-forensic-and-microbiology': [
    { level: 'MPhil', name: 'MPhil in Biotechnology', status: 'listed' },
    { level: 'MPhil', name: 'MPhil in Microbiology', status: 'listed' },
    { level: 'PhD', name: 'PhD in Biotechnology', status: 'listed' },
    { level: 'PhD', name: 'PhD in Microbiology', status: 'listed' },
  ],
  botany: [
    { level: 'MPhil', name: 'MPhil in Botany', status: 'listed' },
    { level: 'PhD', name: 'PhD in Botany', status: 'listed' },
    { level: 'Pathway', name: 'Combined BS/MPhil/PhD pathway in Botany', status: 'listed', note: 'The page names the pathway and gives no further detail.' },
  ],
  chemistry: [
    { level: 'MPhil', name: 'MPhil in Chemistry', status: 'listed' },
    { level: 'PhD', name: 'PhD in Chemistry', status: 'listed', note: 'The department’s page links a PhD page; its content is not summarised here.' },
  ],
  'agricultural-sciences-and-forestry': [{ level: 'MPhil', name: 'MPhil in Forestry', status: 'listed' }],
  'mathematics-and-statistics': [
    { level: 'MPhil', name: 'MPhil in Mathematics', status: 'listed' },
    { level: 'PhD', name: 'PhD in Mathematics', status: 'listed' },
  ],
  physics: [
    { level: 'MS', name: 'MS in Physics', status: 'planned', note: 'The page lists the MS as intended; it also links an MPhil and PhD page.' },
    { level: 'MPhil', name: 'MPhil in Physics', status: 'planned', note: 'The page lists the MPhil as intended.' },
  ],
  zoology: [{ level: 'MSc', name: 'MSc in Zoology', status: 'listed' }],
  'environmental-sciences': [
    { level: 'MS/MPhil', name: 'MS/MPhil in Environmental Sciences', status: 'listed', note: 'The page names a graduate programme as “MS/MPhil”, under the department.' },
    { level: 'PhD', name: 'PhD in Environmental Sciences', status: 'listed', note: 'The page names it as “PhD”, under the department.' },
    { level: 'PG Diploma', name: 'Postgraduate Diploma in Geomatics (GIS and RS)', status: 'listed', note: 'One year.', programme: 'pg-diploma-geomatics' },
  ],
  'economics-and-development-studies': [
    { level: 'MPhil', name: 'MPhil in Economics', status: 'in-preparation', note: 'The page records that the Board of Studies recommended the schemes of studies for the MPhil and PhD in Economics on 11 March 2021, and does not say whether either has started.' },
    { level: 'PhD', name: 'PhD in Economics', status: 'in-preparation' },
    { level: 'MPhil', name: 'MPhil in Development Studies', status: 'in-preparation' },
    { level: 'PhD', name: 'PhD in Development Studies', status: 'in-preparation' },
  ],
  'english-and-foreign-languages': [{ level: 'MPhil', name: 'MPhil in Linguistics', status: 'listed' }],
  'education-and-staff-training': [
    { level: 'MPhil', name: 'MPhil in Education', status: 'listed' },
    { level: 'PhD', name: 'PhD in Education', status: 'planned', note: 'The page says it is planned from spring 2025 and does not say whether it has started.' },
  ],
  'islamic-and-arabic-studies': [
    { level: 'MPhil', name: 'MPhil in Islamic Studies', status: 'listed' },
    { level: 'MPhil', name: 'MPhil in Arabic Studies', status: 'listed' },
    { level: 'PhD', name: 'PhD in Islamic Studies', status: 'listed' },
  ],
  'social-and-gender-studies': [
    { level: 'MPhil', name: 'MPhil in Sociology', status: 'listed' },
    { level: 'PhD', name: 'PhD in Sociology', status: 'listed' },
  ],
  'media-and-communication-studies': [{ level: 'MS', name: 'MS in Media and Communication Studies', status: 'listed', note: 'The page states the entry rule; it is in the department’s questions.' }],
  'pakistan-studies': [{ level: 'Master’s', name: 'Master’s in Pakistan Studies', status: 'listed' }],
  'tourism-and-hospitality': [
    { level: 'MPhil', name: 'MPhil in Tourism and Hospitality', status: 'planned', note: 'The page calls an MPhil and a PhD an aim and gives no date.' },
    { level: 'PhD', name: 'PhD in Tourism and Hospitality', status: 'planned' },
  ],
  'management-commerce': [
    { level: 'MBA', name: 'Master of Business Administration (MBA)', status: 'listed', note: 'For business and non-business streams.', programme: 'mba' },
    { level: 'EMBA', name: 'Executive Master of Business Administration (EMBA)', status: 'listed', note: 'For business and non-business streams.', programme: 'executive-mba' },
    { level: 'MS', name: 'MS in Management Sciences', status: 'listed', programme: 'ms-management-sciences' },
    { level: 'PhD', name: 'PhD in Management Sciences', status: 'listed', programme: 'phd-management-sciences' },
  ],
}

/** The entries of a department that have no programme page of their own: these are the ones its page shows in the "Postgraduate study" band. */
export const postgraduateOf = (department: string): PgItem[] => (POSTGRADUATE[department] ?? []).filter((i) => !i.programme)

export const postgraduateTotal = () => Object.values(POSTGRADUATE).reduce((n, l) => n + l.length, 0)
