'use client'

import { useId, useState } from 'react'

import { T, useI18n } from '../components/I18n'
import { highlight } from '../search/rank'
import { queryWords } from '../search/normalize'

import { countsFor, filterDownloads, type DownloadList } from './downloadsFilter'
import styles from './DownloadsCentre.module.css'

/* The downloads page as a small centre: search the titles, pick a group. The server draws the full list, so it reads without JavaScript;
   the filter only takes titles away. The files are not hosted here, so each group links to the university's page it came from. */
export default function DownloadsCentre({ lists }: { lists: DownloadList[] }) {
  const { t } = useI18n()
  const id = useId()
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState<number | null>(null)
  const shown = filterDownloads(lists, query, group)
  const counts = countsFor(lists, query)
  const all = counts.reduce((a, b) => a + b, 0)
  const found = shown.reduce((a, g) => a + g.items.length, 0)
  const words = queryWords(query)

  return (
    <div className={styles.centre}>
      <div className={styles.bar}>
        <label htmlFor={`${id}-q`} className="sr-only">
          <T k="Search the titles" />
        </label>
        <input
          id={`${id}-q`}
          type="search"
          className={styles.input}
          value={query}
          maxLength={100}
          autoComplete="off"
          placeholder={t('Search forms, rules, policies and manuals')}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <div className={styles.chips} role="group" aria-label={t('Show')}>
        <button type="button" className={`${styles.chip} ${group === null ? styles.on : ''}`} aria-pressed={group === null} onClick={() => setGroup(null)}>
          <T k="All" /> <span className={styles.n}>{all}</span>
        </button>
        {lists.map((l, i) => (
          <button key={l.title} type="button" className={`${styles.chip} ${group === i ? styles.on : ''}`} aria-pressed={group === i} onClick={() => setGroup(i)}>
            {l.short ?? l.title} <span className={styles.n}>{counts[i]}</span>
          </button>
        ))}
      </div>

      <p className={styles.count} role="status" aria-live="polite">
        {found} <T k={found === 1 ? 'title' : 'titles'} />
      </p>

      {shown.length === 0 ? (
        <p className={styles.empty}>
          <T k="No title matches. Try fewer words." />
        </p>
      ) : (
        shown.map((g) => (
          <section key={g.list.title} className={styles.group} aria-label={g.list.title}>
            <div className={styles.head}>
              <h3 className={styles.title}>{g.list.title}</h3>
              <span className={styles.of} dir="ltr">
                {g.items.length === g.total ? g.total : `${g.items.length} / ${g.total}`}
              </span>
            </div>
            <ul className={styles.list}>
              {g.items.map((it, i) => (
                <li key={`${it.title}-${i}`} className={styles.row}>
                  <span className={styles.name}>
                    {highlight(it.title, words).map((p, j) =>
                      p.mark ? (
                        <mark key={j} className={styles.mark}>
                          {p.text}
                        </mark>
                      ) : (
                        <span key={j}>{p.text}</span>
                      ),
                    )}
                  </span>
                  {it.tags.map((tag) => (
                    <span key={tag} className={styles.tag}>
                      {tag}
                    </span>
                  ))}
                </li>
              ))}
            </ul>
            {g.list.note ? <p className={styles.note}>{g.list.note}</p> : null}
            {g.list.href ? (
              <a className={styles.official} href={g.list.href} rel="noopener">
                <T k="See this list on the university's site" />
              </a>
            ) : null}
          </section>
        ))
      )}
    </div>
  )
}
