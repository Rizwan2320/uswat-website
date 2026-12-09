import Link from 'next/link'
import type { ReactNode } from 'react'

import ArticlesStrip from '../facultyArticles/ArticlesStrip'

import { admissions } from '../content/admissions'
import {
  DEPARTMENTS_PATH,
  programmeHref,
  str,
  paragraphs,
  type Doc,
  type ProgrammeCard,
} from '../organisation/shape'

import styles from './Academics.module.css'
import { DEFAULT_STRIP_PHOTO, departmentHero } from './heroSpec'
import {
  Band,
  CoordinatorCards,
  Cta,
  DeptFeed,
  DraftNote,
  Empty,
  FaqList,
  HeadCard,
  HeadIntroCard,
  HeroBanner,
  IconCards,
  IconRows,
  Photo,
  PictureCard,
  Prose,
  SectionNav,
  TitledCards,
} from './blocks'
import { T } from '../components/I18n'
import { ContactList, Sources } from '../offices/blocks'

import AlumniShowcase from './Alumni'
import { contactOf } from './cmsContent'
import { alumniBySlugs, cardOfWork } from './alumni'
import { art } from './profiles/art'
import { disciplinesOf } from './profiles'
import { PG_STATUS_LABEL, POSTGRADUATE, postgraduateOf } from './profiles/postgraduate'
import OrderedBands from './OrderedBands'
import {
  DEPARTMENT_BAND_IDS,
  DEPARTMENT_BAND_LABELS,
  DEPARTMENT_DEFAULT_TINT,
  customId,
  customLabel,
  isStandard,
  shownIds,
  toDepartmentLayout,
  type DepartmentBandId,
} from './pageLayout'
import { departmentNav } from './sectionSet'
import type { DepartmentFeed } from './feed'
import type { DepartmentProfile } from './types'

/* T3, rich layout: used when a profile exists for the department's slug (see profiles/index.ts). */
export default function RichDepartmentPage({
  doc,
  profile,
  programmes,
  feed,
}: {
  doc: Doc
  profile: DepartmentProfile
  programmes: ProgrammeCard[]
  feed: DepartmentFeed
}) {
  const head = profile.team.find((m) => m.role === 'head')
  const coordinators = profile.team.filter((m) => m.role === 'coordinator')
  const members = profile.team.filter((m) => m.role === 'member')
  const programmeNames = new Map(programmes.map((p) => [p.slug, p.name]))
  const vision = str(doc.vision) ?? profile.vision
  const mission = str(doc.mission) ?? profile.mission

  // Disciplines: the profile's order first, then any other programme of the department.
  const order = profile.disciplines
  const sorted = [...programmes].sort((a, b) => {
    const ia = order.indexOf(a.slug)
    const ib = order.indexOf(b.slug)
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib)
  })
  const known = disciplinesOf(profile.slug)
  const programmeCards = sorted.map((p) => {
    const d = known.find((k) => k.slug === p.slug)
    return { p, d }
  })

  const alumni = profile.alumniCards?.length
    ? profile.alumniCards
    : alumniBySlugs(profile.alumni ?? []).map(cardOfWork)
  const postgraduate = postgraduateOf(profile.slug)
  // degrees that have a programme page of their own are shown under Programmes, so this section points there instead of repeating them
  const postgraduateLinked = (POSTGRADUATE[profile.slug] ?? []).filter((i) => i.programme)
  const ref = profile.reference
  // phones and e-mails from the CMS record first, the profile's sourced ones as the fallback
  const contact = contactOf(doc, ref)
  const hasContact = Boolean(contact.phones.length || contact.emails.length)

  const stats = [
    { value: programmes.length, label: 'degree programmes' },
    {
      value: profile.durationText ?? '4 years',
      label: profile.durationNote ?? 'eight semesters each',
    },
    { value: profile.labs.length, label: 'laboratories' },
    { value: profile.research.length, label: 'research areas' },
  ]
  // the same sections on every department page (sectionSet.ts); Sources only where the profile has a source reference
  const layout = toDepartmentLayout(doc)
  const standard = !layout || isStandard(layout, DEPARTMENT_BAND_IDS)
  const shown = shownIds(layout, DEPARTMENT_BAND_IDS)
  const sections: Record<DepartmentBandId, (tint: boolean) => ReactNode> = {
    news: (tint) => (
    <Band
      id="news"
      tint={tint}
      kicker="Latest"
      title="News, events and notices"
      lede={'Announcements from {name}. Items tagged "{name}" in the CMS appear here.'}
      vars={{ name: profile.shortName }}
    >
      <DeptFeed feed={feed} />
    </Band>
    ),
    'overview': (tint) => (
      <>
      <Band id="overview" tint={tint} kicker="About" title="About {name}" vars={{ name: profile.shortName }}>
        <div className={styles.split}>
          <Prose paragraphs={profile.about} />
          {head?.photo ? (
            <HeadIntroCard
              name={head.name}
              title={head.title}
              photo={head.photo}
              label={head.roleLabel}
            />
          ) : (
            <Photo
              art={
                profile.tile ??
                art('dcst', 'tile', 'Illustration of a computer chip with the letters DCST')
              }
            />
          )}
        </div>
        <div className={styles.vm}>
          <div className={styles.vmCard}>
            <h3>
              <T k="Vision" />
            </h3>
            {paragraphs(vision).map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
          <div className={styles.vmCard}>
            <h3>
              <T k="Mission" />
            </h3>
            {paragraphs(mission).map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
        </div>
      </Band>
      </>
    ),
    'why': (tint) => (
      <>
      <Band id="why" tint={tint} kicker="Why study here" title="Why {name}" vars={{ name: profile.shortName }}>
        <IconCards items={profile.highlights} />
      </Band>
      </>
    ),
    'programmes': (tint) => (
      <>
      <Band
        id="programmes"
        tint={tint}
        kicker="Degrees"
        title="Programmes"
        lede={
          profile.programmesLede ??
          'Five four-year BS programmes share one first year. Choose the one that matches how you like to work.'
        }
      >
        {programmeCards.length ? (
          <ul
            className={styles.pics}
            style={
              programmeCards.length === 4
                ? ({ '--pic-min': '420px' } as React.CSSProperties)
                : undefined
            }
          >
            {programmeCards.map(({ p, d }) => (
              <PictureCard
                key={p.id}
                art={p.tile ?? d?.tile ?? profile.tile ?? art('dcst', 'tile')}
                title={p.name}
                href={programmeHref(p.slug)}
                tag={d?.shortName}
                meta={[p.level, p.duration, d?.centre].filter(Boolean).join(' · ')}
                text={d?.summary ?? ''}
                more="Explore programme"
              />
            ))}
          </ul>
        ) : (
          <p>
            <T k="No programmes are listed for this department yet." />
          </p>
        )}
      </Band>
      </>
    ),
    'postgraduate': (tint) => (
      <>
      <Band
        id="postgraduate"
        tint={tint}
        kicker="Beyond the BS"
        title="Postgraduate study"
        lede={
          postgraduate.length
            ? 'Postgraduate degrees that the department’s page names. The page gives no course list, fee or intake date for them, so none is shown here; the admissions notices announce each intake.'
            : undefined
        }
      >
        {postgraduate.length ? (
          <IconCards
            items={postgraduate.map((i) => ({
              icon: 'cap' as const,
              title: i.name,
              text: `${PG_STATUS_LABEL[i.status]}.${i.note ? ` ${i.note}` : ''}`,
            }))}
          />
        ) : postgraduateLinked.length ? (
          <Empty>
            The department’s postgraduate degrees have programme pages of their own. They are listed
            under Programmes above.
          </Empty>
        ) : (
          <Empty>The department has not added postgraduate degrees to this page yet.</Empty>
        )}
      </Band>
      </>
    ),
    'labs': (tint) => (
      <>
      <Band
        id="labs"
        tint={tint}
        kicker="Facilities"
        title="Laboratories and studios"
        lede="Every programme includes regular laboratory work."
      >
        {profile.labs.length ? (
          <ul className={styles.pics}>
            {profile.labs.map((l) => (
              <PictureCard
                key={l.title}
                art={{ ...l.art, alt: '' }}
                title={l.title}
                text={l.text}
                tools={l.tools}
              />
            ))}
          </ul>
        ) : (
          <Empty>The department has not listed its laboratories yet.</Empty>
        )}
      </Band>
      </>
    ),
    'research': (tint) => (
      <>
      <Band id="research" tint={tint} kicker="Research" title="Research areas">
        {profile.research.length ? (
          <TitledCards items={profile.research} />
        ) : (
          <Empty>The department has not listed its research areas yet.</Empty>
        )}
      </Band>
      </>
    ),
    'careers': (tint) => (
      <>
      <Band
        id="careers"
        tint={tint}
        kicker="After graduation"
        title="Careers"
        lede="Where graduates of the department go to work."
      >
        {profile.careers.length ? (
          <IconRows items={profile.careers} />
        ) : (
          <Empty>The department has not listed careers for its graduates yet.</Empty>
        )}
      </Band>
      </>
    ),
    'student-life': (tint) => (
      <>
      <Band id="student-life" tint={tint} kicker="Beyond the classroom" title="Student life">
        {profile.studentLife.length ? (
          <IconCards items={profile.studentLife} />
        ) : (
          <Empty>The department has not added student life activities yet.</Empty>
        )}
      </Band>
      </>
    ),
    'people': (tint) => (
      <>
      <Band
        id="people"
        tint={tint}
        kicker="Faculty"
        title={profile.peopleTitle ?? 'Leadership and coordinators'}
        lede={
          profile.peopleLede ??
          'Each programme has a coordinator who guides students through the study plan.'
        }
      >
        {head ? <HeadCard member={head} /> : null}
        {coordinators.length ? (
          <>
            <h3 className={styles.subhead}>
              <T k="Programme coordinators" />
            </h3>
            <CoordinatorCards
              members={coordinators}
              programmeNames={programmeNames}
              programmeHref={programmeHref}
            />
          </>
        ) : null}
        {members.length ? (
          <>
            <h3 className={styles.subhead}>
              <T k="Faculty members" />
            </h3>
            <CoordinatorCards
              compact
              members={members}
              programmeNames={programmeNames}
              programmeHref={programmeHref}
            />
          </>
        ) : null}
        {!head && !coordinators.length && !members.length ? (
          <Empty>
            The department has not added its faculty to this page yet. The{' '}
            <Link href="/people">people directory</Link> lists staff of the university.
          </Empty>
        ) : null}
      </Band>
      </>
    ),
    'alumni': (tint) => (
      <>
      <AlumniShowcase
        tint={tint}
        items={alumni}
        lede={`Theses, projects and papers by graduates of the department's programmes.${alumni.some((a) => a.href) ? ' Select a card to read about the work.' : ''}`}
        emptyText="The department has not added alumni work yet."
      />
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
    'contact': (tint) => (
      <>
      <Band id="contact" tint={tint} kicker="Contact" title="Contact {name}" vars={{ name: profile.shortName }}>
        {hasContact ? (
          <ContactList phones={contact.phones} emails={contact.emails} />
        ) : (
          <Empty>
            The department has not added contact details yet. The{' '}
            <Link href="/contact/directory">contact directory</Link> lists the university’s offices
            and numbers.
          </Empty>
        )}
      </Band>
      </>
    ),
    'sources': (tint) => (
      <>
      {ref ? (
        <Band id="sources" tint={tint} kicker="Where this comes from" title="Sources">
          {profile.status === 'draft' ? (
            <p className={styles.note}>
              <T k="Only the facts listed below come from the university’s own pages. The rest of this page, including the laboratories, research areas, careers and study plans, is illustrative text that the faculty has not yet reviewed." />
            </p>
          ) : null}
          <Sources sources={ref.sources} verifiedAt={ref.verifiedAt} openPoints={ref.openPoints} />
        </Band>
      ) : null}
      </>
    ),
  }
  // the in-page menu follows the order the head chose; a section left out of the list is not in it
  const navItems = standard
    ? departmentNav(Boolean(ref))
    : (layout ?? []).flatMap((b) =>
        b.kind === 'builtIn'
          ? b.band === 'sources' && !ref
            ? []
            : [{ id: b.band, label: DEPARTMENT_BAND_LABELS[b.band] }]
          : [{ id: customId(b), label: customLabel(b) }],
      )
  return (
    <div className={styles.root}>
      <HeroBanner
        hero={departmentHero(profile)}
        crumbs={[
          { label: 'Home', href: '/' },
          { label: 'Academics', href: '/academics' },
          { label: 'Departments', href: DEPARTMENTS_PATH },
          { label: profile.shortName },
        ]}
        lead={profile.intro}
        actions={[
          ...(shown.has('programmes') ? [{ label: 'Explore programmes', href: '#programmes' }] : []),
          ...(shown.has('news') ? [{ label: 'News and notices', href: '#news', ghost: true }] : []),
        ]}
        stats={stats.map((st, i) => ({
          ...st,
          icon: (['cap', 'book', 'flask', 'search'] as const)[i % 4],
        }))}
        campus={profile.campusPhoto ?? DEFAULT_STRIP_PHOTO}
      />
      <SectionNav items={navItems} />

      <OrderedBands layout={layout} ids={DEPARTMENT_BAND_IDS} defaultTint={DEPARTMENT_DEFAULT_TINT} sections={sections} />

      <div className="container">
        <ArticlesStrip kind="department" slug={profile.slug} />
      </div>

      <div className="container">
        <Cta
          title="Ready to apply?"
          text="Applications open through the university admissions portal. Merit lists and announcements are posted on the notices page."
          actions={[
            { label: 'Apply online', href: admissions.applyUrl },
            ...(shown.has('programmes') ? [{ label: 'Explore programmes', href: '#programmes', ghost: true }] : []),
          ]}
        />
      </div>
      {profile.status === 'draft' ? <DraftNote /> : null}
    </div>
  )
}
