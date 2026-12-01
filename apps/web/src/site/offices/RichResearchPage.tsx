import styles from '../academics/Academics.module.css'
import { Band, Cta, HeroBanner, PictureCard, SectionNav, SiteLink } from '../academics/blocks'
import { DEFAULT_STRIP_PHOTO, pageHero } from '../academics/heroSpec'
import AcademicIcon from '../academics/AcademicIcon'
import { officeHref } from '../organisation/shape'

import { Milestones, Sources } from './blocks'
import { ADMINISTRATION_PATH, RESEARCH } from './landings'
import { officesListedOn, profileForOffice, profileForPage } from './profiles'

/* T2 section landing for /research. */
export default function RichResearchPage() {
  const offices = officesListedOn('research')
  const oric = profileForOffice('oric-2')
  const group = profileForPage('research-group')
  const nav = [
    { id: 'offices', label: 'Research offices' },
    ...(group ? [{ id: 'groups', label: 'Research group' }] : []),
    { id: 'resources', label: 'Journal and library' },
    ...(oric?.milestones?.length ? [{ id: 'conferences', label: 'Conferences' }] : []),
    { id: 'sources', label: 'Sources' },
  ]
  return (
    <div className={styles.root}>
      <HeroBanner
        hero={pageHero('Research')}
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Research' }]}
        lead={RESEARCH.lead}
        facts={[
          ['Research offices', String(offices.length)],
          ['Journal', 'SUJRIS'],
        ]}
        actions={[
          { label: 'Research offices', href: '#offices' },
          { label: 'Administration', href: ADMINISTRATION_PATH, ghost: true },
        ]}
        stats={RESEARCH.stats.map((st, i) => ({ ...st, icon: (['flask', 'book', 'search', 'globe'] as const)[i % 4] }))}
        campus={DEFAULT_STRIP_PHOTO}
      />
      <SectionNav items={nav} />

      <Band id="offices" kicker="Offices" title="Research offices" lede="The offices that look after research at the university.">
        <ul className={styles.pics}>
          {offices.map((o) => (
            <PictureCard
              key={o.slug}
              art={o.hero}
              title={o.name}
              href={officeHref(o.slug)}
              tag={o.shortName}
              meta={`${o.people.length} people listed`}
              text={o.lead}
              more="Open the office"
            />
          ))}
        </ul>
      </Band>

      {group ? (
        <Band id="groups" tint kicker="Groups" title="Research group" lede="A research group with its own page on the university’s site.">
          <ul className={styles.pics}>
            <PictureCard
              art={group.hero}
              title={group.name}
              href={group.path!}
              tag={group.shortName}
              meta={`${group.people.length} people listed`}
              text={group.lead}
              more="Open the group"
            />
          </ul>
        </Band>
      ) : null}

      <Band id="resources" tint={!group} kicker="Publishing and reading" title="Journal and library">
        <ul className={styles.cards} style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))' }}>
          {RESEARCH.resources.map((r) => (
            <li key={r.title} className={styles.card}>
              <span className={styles.icon}>
                <AcademicIcon name={r.icon} />
              </span>
              <h3 className={styles.cardTitle}>{r.title}</h3>
              <p className={styles.cardText}>{r.text}</p>
              <SiteLink href={r.href} className={styles.more}>
                {r.linkLabel} →
              </SiteLink>
            </li>
          ))}
        </ul>
      </Band>

      {oric?.milestones?.length ? (
        <Band id="conferences" tint={Boolean(group)} kicker="Events" title={oric.milestonesTitle ?? 'Conferences'}>
          <Milestones items={oric.milestones} />
        </Band>
      ) : null}

      <Band id="sources" tint={!group || !oric?.milestones?.length} kicker="Where this comes from" title="Sources">
        <Sources sources={RESEARCH.sources} verifiedAt={RESEARCH.verifiedAt} />
      </Band>

      <div className="container">
        <Cta
          title="Contact the research office"
          text="ORIC and DASR have their own pages with the people who run them."
          actions={[
            { label: 'ORIC', href: officeHref('oric-2') },
            { label: 'DASR', href: officeHref('advanced-studies-and-research-board'), ghost: true },
          ]}
        />
      </div>
    </div>
  )
}

