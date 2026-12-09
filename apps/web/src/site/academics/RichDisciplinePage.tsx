import type { ReactNode } from 'react'

import { safeHref } from '../../utilities/safeHref'
import { T } from '../components/I18n'
import { admissions } from '../content/admissions'
import {
  DEPARTMENTS_PATH,
  departmentHref,
  rel,
  str,
  paragraphs,
  type Doc,
} from '../organisation/shape'

import styles from './Academics.module.css'
import AlumniShowcase from './Alumni'
import { alumniForProgramme, cardOfWork } from './alumni'
import {
  Band,
  Chips,
  CoordinatorNote,
  Cta,
  Curriculum,
  DeptFeed,
  DraftNote,
  Empty,
  FaqList,
  HeroBanner,
  IconCards,
  IconRows,
  Photo,
  Prose,
  SectionNav,
  TitledCards,
} from './blocks'
import { DEFAULT_STRIP_PHOTO, programmeHero } from './heroSpec'
import { programmeDisplayName } from './programmeName'
import OrderedBands from './OrderedBands'
import {
  PROGRAMME_BAND_IDS,
  PROGRAMME_BAND_LABELS,
  PROGRAMME_DEFAULT_TINT,
  customId,
  customLabel,
  isStandard,
  shownIds,
  toProgrammeLayout,
  type ProgrammeBandId,
} from './pageLayout'
import { PROGRAMME_SECTIONS } from './sectionSet'
import { coordinatorOf, departmentPath, profileForDepartment } from './profiles'
import type { DepartmentFeed } from './feed'
import type { DisciplineProfile } from './types'

const STEPS = [
  {
    title: 'Check eligibility',
    text: 'Read the eligibility on this page and keep your documents ready.',
  },
  {
    title: 'Apply online',
    text: 'Apply on the university admissions portal while an intake is open.',
  },
  {
    title: 'Watch the merit list',
    text: 'Merit lists are published on the university notices page.',
  },
  { title: 'Enrol', text: 'Pay the fee and complete enrolment by the date on the notice.' },
]

/* T4, rich layout: used when a profile exists for the programme's slug. `siblings` are the department's published programmes. */
export default function RichDisciplinePage({
  doc,
  profile,
  feed,
}: {
  doc: Doc
  profile: DisciplineProfile
  feed: DepartmentFeed
}) {
  // the full name ("BS Computer Science"), never the abbreviation alone, even when the stored record only has "BS CS"
  const name = programmeDisplayName(str(doc.name), profile)
  const dept = rel(doc.department)
  const campus = rel(doc.campus)
  const eligibility = str(doc.eligibility) ?? profile.eligibility ?? null
  // links the programme's own record holds (an unsafe address is dropped); the university's admissions portal is the fallback for Apply
  const applyHref = safeHref(str(doc.applyUrl)) ?? admissions.applyUrl
  const curriculumHref = safeHref(str(doc.curriculumUrl))
  const feeHref = safeHref(str(doc.feeLink))
  const courseCount = profile.years.reduce(
    (n, y) => n + y.semesters.reduce((m, s) => m + s.courses.length, 0),
    0,
  )
  const coordinator = coordinatorOf(profile.department, profile.slug)
  const department = profileForDepartment(profile.department)
  const deptHref = department ? departmentPath(department) : null

  const alumni = profile.alumniCards?.length
    ? profile.alumniCards
    : alumniForProgramme(profile.slug).slice(0, 3).map(cardOfWork)

  const facts: [string, string][] = [
    ['Level', str(doc.level) ?? profile.level ?? 'BS'],
    ['Duration', str(doc.duration) ?? profile.duration ?? '4 years'],
    ...(profile.centre ? ([['Centre', profile.centre]] as [string, string][]) : []),
    ...(campus && str(campus.name) ? ([['Campus', str(campus.name)!]] as [string, string][]) : []),
  ]
  const crumbs = [
    { label: 'Home', href: '/' },
    { label: 'Academics', href: '/academics' },
    ...(deptHref
      ? [
          {
            label: (dept && str(dept.name)) || department?.shortName || 'Department',
            href: deptHref,
          },
        ]
      : dept && str(dept.slug)
        ? [{ label: str(dept.name) ?? 'Department', href: departmentHref(str(dept.slug)!) }]
        : [{ label: 'Departments', href: DEPARTMENTS_PATH }]),
    { label: profile.shortName },
  ]
  const layout = toProgrammeLayout(doc)
  const standard = !layout || isStandard(layout, PROGRAMME_BAND_IDS)
  const shown = shownIds(layout, PROGRAMME_BAND_IDS)
  const sections: Record<ProgrammeBandId, (tint: boolean) => ReactNode> = {
    news: (tint) => (
    <Band
      id="news"
      tint={tint}
      kicker="From the department"
      title="News, events and notices"
      lede="Announcements from the department that runs this programme."
    >
      <DeptFeed feed={feed} />
    </Band>
    ),
    'overview': (tint) => (
      <>
      <Band id="overview" tint={tint} kicker="About the programme" title="About {name}" vars={{ name }}>
        <div className={styles.split}>
          <div>
            <Prose paragraphs={profile.about} />
            {coordinator ? <CoordinatorNote member={coordinator} /> : null}
          </div>
          <Photo art={profile.figure} />
        </div>
      </Band>
      </>
    ),
    'why': (tint) => (
      <>
      <Band id="why" tint={tint} kicker="Why study it" title="Why {name}" vars={{ name }}>
        {profile.whyStudy.length ? (
          <IconCards items={profile.whyStudy} />
        ) : (
          <Empty>The department has not added reasons to study this programme yet.</Empty>
        )}
      </Band>
      </>
    ),
    'outcomes': (tint) => (
      <>
      <Band id="outcomes" tint={tint} kicker="Outcomes" title="What you will learn">
        {!profile.outcomes.length && !profile.skills.length ? (
          <Empty>The department has not added learning outcomes yet.</Empty>
        ) : (
          <div className={styles.split} style={{ alignItems: 'start' }}>
            <ul className={`${styles.list} ${styles.outcomes}`}>
              {profile.outcomes.map((o) => (
                <li key={o}>{o}</li>
              ))}
            </ul>
            <div className={styles.skills} style={{ gridTemplateColumns: '1fr' }}>
              {profile.skills.map((g) => (
                <div key={g.group} className={styles.skillGroup}>
                  <h3>{g.group}</h3>
                  <Chips items={g.items} />
                </div>
              ))}
            </div>
          </div>
        )}
      </Band>
      </>
    ),
    'curriculum': (tint) => (
      <>
      <Band
        id="curriculum"
        tint={tint}
        kicker="Study plan"
        title="Curriculum by year"
        lede={
          profile.curriculumLede ??
          'The first year is shared with the other programmes of the department. Elective courses are chosen from the tracks below.'
        }
      >
        {profile.years.length ? (
          <>
            <Curriculum years={profile.years} />
            <p className={styles.note}>
              <T k="Course lists are a plan, not a timetable. The department publishes the approved scheme of studies for each intake." />
            </p>
          </>
        ) : (
          <Empty>The department has not added the study plan yet.</Empty>
        )}
      </Band>
      </>
    ),
    'tracks': (tint) => (
      <>
      <Band id="tracks" tint={tint} kicker="Electives" title="Elective tracks">
        {profile.tracks.length ? (
          <TitledCards items={profile.tracks} />
        ) : (
          <Empty>This programme has no elective tracks listed yet.</Empty>
        )}
      </Band>
      </>
    ),
    'careers': (tint) => (
      <>
      <Band id="careers" tint={tint} kicker="After graduation" title="Careers and further study">
        {profile.careers.length ? (
          <IconRows items={profile.careers} />
        ) : (
          <Empty>The department has not listed careers for graduates of this programme yet.</Empty>
        )}
      </Band>
      </>
    ),
    'alumni': (tint) => (
      <>
      <AlumniShowcase
        tint={tint}
        items={alumni}
        lede={`Theses, projects and papers by graduates of {name}.${alumni.some((a) => a.href) ? ' Select a card to read about the work.' : ''}`}
        vars={{ name: profile.badge ?? `BS ${profile.shortName}` }}
        emptyText="The department has not added alumni work for this programme yet."
      />
      </>
    ),
    'admission': (tint) => (
      <>
      <Band id="admission" tint={tint} kicker="Admission" title="Eligibility and how to apply">
        {eligibility ? <Prose paragraphs={paragraphs(eligibility)} /> : null}
        <ol className={styles.steps} style={{ marginTop: 20 }}>
          {STEPS.map((s) => (
            <li key={s.title} className={styles.step}>
              <h3 className={styles.cardTitle}>
                <T k={s.title} />
              </h3>
              <p className={styles.cardText}>
                <T k={s.text} />
              </p>
            </li>
          ))}
        </ol>
      </Band>
      </>
    ),
    'faq': (tint) => (
      <>
      <Band id="faq" tint={tint} kicker="Good to know" title="Questions">
        {profile.faq.length ? (
          <FaqList items={profile.faq} />
        ) : (
          <Empty>The department has not added answers to common questions yet.</Empty>
        )}
      </Band>
      </>
    ),
  }
  // the in-page menu follows the order the coordinator chose; a section left out of the list is not in it
  const navItems = standard
    ? PROGRAMME_SECTIONS
    : (layout ?? []).map((b) =>
        b.kind === 'builtIn' ? { id: b.band, label: PROGRAMME_BAND_LABELS[b.band] } : { id: customId(b), label: customLabel(b) },
      )
  return (
    <div className={styles.root}>
      <HeroBanner
        hero={programmeHero(name, profile.tagline, department, profile.cmsHero)}
        crumbs={crumbs}
        lead={profile.summary}
        facts={facts}
        actions={[
          ...(shown.has('curriculum') ? [{ label: 'See the curriculum', href: '#curriculum' }] : []),
          ...(shown.has('admission') ? [{ label: 'How to apply', href: '#admission', ghost: true }] : []),
        ]}
        stats={[
          { value: profile.years.length, label: 'years', icon: 'cap' },
          { value: profile.years.length * 2, label: 'semesters', icon: 'book' },
          { value: courseCount, label: 'courses in the plan', icon: 'layers' },
          { value: profile.tracks.length, label: 'elective tracks', icon: 'spark' },
        ]}
        campus={department?.campusPhoto ?? DEFAULT_STRIP_PHOTO}
      />
      <SectionNav items={navItems} />

      <OrderedBands layout={layout} ids={PROGRAMME_BAND_IDS} defaultTint={PROGRAMME_DEFAULT_TINT} sections={sections} />

      <div className="container">
        <Cta
          title="Study {name}"
          vars={{ name }}
          text="Applications open through the university admissions portal. Merit lists and announcements are posted on the notices page."
          actions={[
            { label: 'Apply online', href: applyHref },
            ...(curriculumHref ? [{ label: 'Curriculum (PDF)', href: curriculumHref, ghost: true }] : []),
            ...(feeHref ? [{ label: 'Fee information', href: feeHref, ghost: true }] : []),
            ...(deptHref || (dept && str(dept.slug))
              ? [
                  {
                    label: 'Visit the department',
                    href: deptHref ?? departmentHref(str(dept!.slug)!),
                    ghost: true,
                  },
                ]
              : []),
          ]}
        />
      </div>
      {profile.status === 'draft' ? <DraftNote /> : null}
    </div>
  )
}
