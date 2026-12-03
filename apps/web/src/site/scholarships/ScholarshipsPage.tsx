import Link from 'next/link'

import PageHeader from '../components/kit/PageHeader'
import { T } from '../components/I18n'

import { FORMS, NOTICES, OFFICE, OFFICE_RULE, SCHEMES } from './data'
import styles from './Scholarships.module.css'

/* Scholarships and financial aid. Names, forms and staff come from the Financial Aid and Downloads profiles (data.ts); the page
   says outright what the university has not published instead of guessing it. Server component: no script on this page. */
export default function ScholarshipsPage() {
  return (
    <>
      <PageHeader
        title="Scholarships and financial aid"
        crumbs={[{ label: 'Home', href: '/' }, { label: 'Admissions', href: '/admissions' }, { label: 'Scholarships' }]}
      />
      <div className="container">
        <div className={styles.wrap}>
          <div className={styles.banner} role="note">
            <strong>
              <T k="What the university has not published" />
            </strong>
            <T k="The university's pages name the schemes below but give no amounts, eligibility rules, deadlines or application steps. This page does not guess them. Ask the Financial Aid Office before you apply." />
          </div>

          {NOTICES.length > 0 ? (
            <section className={styles.section} aria-labelledby="sch-notices">
              <h2 className={styles.h} id="sch-notices">
                <T k="Current notices" />
              </h2>
              <p className={styles.lead}>
                <T k="These open the university's own notice, on its own website." />
              </p>
              <ul className={styles.notices}>
                {NOTICES.map((n) => (
                  <li key={n.href} className={styles.notice}>
                    <a href={n.href} target="_blank" rel="noopener noreferrer">
                      <span>
                        {n.label}
                        <span className={styles.hint}>
                          <T k="Opens the university's website" />
                        </span>
                      </span>
                      <span aria-hidden="true">↗</span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section className={styles.section} aria-labelledby="sch-list">
            <h2 className={styles.h} id="sch-list">
              <T k="Schemes the Financial Aid Office lists" />
            </h2>
            <p className={styles.lead}>
              <T k="Names as the office writes them. A label appears only where the name itself says it." />
            </p>
            <ol className={styles.grid}>
              {SCHEMES.map((s) => (
                <li key={s.id} id={s.id} className={styles.card}>
                  <span>{s.name}</span>
                  {s.kind ? (
                    <span className={styles.chip}>
                      <T k={s.kind} />
                    </span>
                  ) : null}
                </li>
              ))}
            </ol>
          </section>

          {OFFICE_RULE ? (
            <section className={styles.section} aria-labelledby="sch-rule">
              <h2 className={styles.h} id="sch-rule">
                <T k="One rule the office states" />
              </h2>
              <p className={styles.rule}>{OFFICE_RULE}</p>
            </section>
          ) : null}

          {FORMS.length > 0 ? (
            <section className={styles.section} aria-labelledby="sch-forms">
              <h2 className={styles.h} id="sch-forms">
                <T k="Forms the university lists" />
              </h2>
              <p className={styles.lead}>
                <T k="Titles exactly as the university gives them, some with a year in the title. The files themselves are on the university's website." />
              </p>
              <ul className={styles.forms}>
                {FORMS.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
              <p className={styles.links}>
                <Link className={`${styles.btn} ${styles.btnAlt}`} href="/downloads">
                  <T k="Downloads" />
                </Link>
              </p>
            </section>
          ) : null}

          <section className={styles.section} aria-labelledby="sch-office">
            <h2 className={styles.h} id="sch-office">
              <T k="Ask the office" />
            </h2>
            <p className={styles.lead}>{OFFICE.name}</p>
            <ul className={styles.people}>
              {OFFICE.people.map((p) => (
                <li key={p.name}>
                  <strong>{p.name}</strong> <span>{p.title}</span>
                </li>
              ))}
            </ul>
            <p className={styles.links}>
              <Link className={styles.btn} href={OFFICE.onSite}>
                <T k="Office page" />
              </Link>
              <a className={`${styles.btn} ${styles.btnAlt}`} href={OFFICE.page} target="_blank" rel="noopener noreferrer">
                <T k="Opens the university's website" />
              </a>
            </p>
          </section>

          <p className={styles.fine}>
            <T k="Read from the university's Financial Aid Office page on" /> {OFFICE.verifiedAt}. <T k="Names and the rule are the office's own words; check them with the office before you rely on them." />
          </p>
        </div>
      </div>
    </>
  )
}
