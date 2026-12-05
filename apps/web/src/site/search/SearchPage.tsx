import PageHeader from '../components/kit/PageHeader'
import Pagination from '../components/kit/Pagination'
import { T } from '../components/I18n'

import { highlight } from './rank'
import type { Found } from './queries'
import styles from './Search.module.css'
import { FILTERS, searchHref, type SearchParams } from './shape'

/** Text with the matched words marked. The parts come from the visitor's words, which are only ever rendered as text. */
function Marked({ text, words }: { text: string; words: string[] }) {
  return (
    <>
      {highlight(text, words).map((p, i) =>
        p.mark ? (
          <mark key={i} className={styles.mark}>
            {p.text}
          </mark>
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </>
  )
}

/* The form and the filters are plain links and a GET form, so search works without JavaScript and a result page can be linked or bookmarked. */
export default function SearchPage({ params, found }: { params: SearchParams; found: Found }) {
  const showQuick = found.quick.length > 0 && params.page === 1
  const marks = found.fuzzy ? [] : found.words // with a spelling slip nothing is marked rather than guessed
  return (
    <>
      <PageHeader title="Search" crumbs={[{ label: 'Home', href: '/' }, { label: 'Search' }]} />
      <div className="container">
        <div className={styles.wrap}>
          <form className={styles.form} action="/search" method="get" role="search">
            <label htmlFor="q" className="sr-only">
              <T k="Search" />
            </label>
            <input id="q" name="q" type="search" className={styles.input} defaultValue={params.q} maxLength={100} autoComplete="off" />
            {params.type ? <input type="hidden" name="type" value={params.type} /> : null}
            <button type="submit" className={styles.button}>
              <T k="Search" />
            </button>
          </form>

          {params.q && Object.values(found.counts).some((n) => n > 0) ? (
            <nav className={styles.filters} aria-label="Filter by type">
              {FILTERS.map((f) => {
                const n = f.key === '' ? Object.values(found.counts).reduce((a, b) => a + b, 0) : (found.counts[f.key] ?? 0)
                const active = (params.type ?? '') === f.key
                if (!active && n === 0 && f.key !== '') return null
                return (
                  <a
                    key={f.key || 'all'}
                    className={`${styles.chip} ${active ? styles.chipOn : ''}`}
                    href={searchHref({ q: params.q, page: 1, ...(f.key ? { type: f.key } : {}) })}
                    aria-current={active ? 'true' : undefined}
                  >
                    <T k={f.label} /> <span className={styles.n}>{n}</span>
                  </a>
                )
              })}
            </nav>
          ) : null}

          {showQuick ? (
            <section className={styles.quick} aria-label="Quick links">
              <h2 className={styles.quickTitle}>
                <T k="Quick Links" />
              </h2>
              <ul className={styles.quickList}>
                {found.quick.map((l) => (
                  <li key={l.href}>
                    <a className={styles.quickLink} href={l.href} {...(l.external ? { rel: 'noopener' } : {})}>
                      <T k={l.label} />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {!params.q ? (
            <p className={styles.empty}>
              <T k="Type a word to search news, notices, events, jobs, tenders, pages, people, departments and offices." />
            </p>
          ) : found.hits.length === 0 ? (
            <p className={styles.empty} role="status">
              <T k="No results found." />
            </p>
          ) : (
            <>
              <p className={styles.count} role="status">
                {found.total} <T k={found.total === 1 ? 'result' : 'results'} />
              </p>
              {found.fuzzy ? (
                <p className={styles.note}>
                  <T k="Nothing matched exactly, so these are close spellings." />
                </p>
              ) : null}
              <ul className={styles.list}>
                {found.hits.map((h) => (
                  <li key={h.id} className={styles.hit}>
                    {h.type || h.ended || h.sample ? (
                      <div className={styles.meta}>
                        {h.type ? <span className={styles.type}><T k={h.type} /></span> : null}
                        {h.ended ? (
                          <span className={styles.flag}>
                            <T k={h.ended} />
                          </span>
                        ) : null}
                        {h.sample ? (
                          <span className={styles.flag}>
                            <T k="Sample" />
                          </span>
                        ) : null}
                      </div>
                    ) : null}
                    <h2 className={styles.title}>
                      <a className={styles.link} href={h.href}>
                        <Marked text={h.title} words={marks} />
                      </a>
                    </h2>
                    {h.description ? (
                      <p className={styles.desc}>
                        <Marked text={h.description} words={marks} />
                      </p>
                    ) : null}
                    {h.snippet ? (
                      <p className={styles.snippet}>
                        <span className={styles.found}>
                          <T k="Found in the text" />
                        </span>{' '}
                        <Marked text={h.snippet} words={marks} />
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
              <Pagination page={found.page} pageCount={found.totalPages} hrefFor={(n) => searchHref({ q: params.q, page: n, ...(params.type ? { type: params.type } : {}) })} />
            </>
          )}
        </div>
      </div>
    </>
  )
}
