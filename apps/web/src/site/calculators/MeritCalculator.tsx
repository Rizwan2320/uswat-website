'use client'

import { useId, useState } from 'react'

import { T, useI18n } from '../components/I18n'
import { SamplePill } from '../organisation/SamplePill'

import { isSample, type MeritConfig } from './config'
import { meritAggregate, type Entry, type ProblemCode } from './merit'
import styles from './Calculators.module.css'

const MESSAGE: Record<ProblemCode, string> = {
  missing: 'Enter a number.',
  notNumber: 'Use digits only, for example 845 or 78.5.',
  tooBig: 'That number is too large.',
  zeroTotal: 'Total marks cannot be zero.',
  overTotal: 'Marks obtained cannot be more than the total.',
}

/* Marks in, aggregate out, live in the browser. Nothing is sent or stored. */
export default function MeritCalculator({ merit }: { merit: MeritConfig }) {
  const { t } = useI18n()
  const id = useId()
  const sample = isSample(merit.provenance)
  const [entries, setEntries] = useState<Record<string, Entry>>(() => Object.fromEntries(merit.parts.map((p) => [p.key, { obtained: '', total: '' }])))
  const result = meritAggregate(merit.parts, entries)
  const set = (key: string, field: keyof Entry, value: string) => setEntries((e) => ({ ...e, [key]: { ...e[key], [field]: value } }))
  const bad = (key: string, field: 'obtained' | 'total') => (result.state === 'problems' ? result.problems.find((p) => p.key === key && p.field === field) : undefined)

  return (
    <section className={styles.card} aria-labelledby={`${id}-h`}>
      <div className={styles.cardHead}>
        <h2 id={`${id}-h`} className={styles.h}>
          <T k="Merit calculator" />
        </h2>
        {sample ? <SamplePill /> : null}
      </div>
      <p className={styles.lead}>
        <T k="Type the marks you obtained and the total marks for each part. The aggregate updates as you type." />
      </p>
      <div className={styles.parts}>
        {merit.parts.map((p) => (
          <fieldset key={p.key} className={styles.part}>
            <legend className={styles.legend}>
              <T k={p.label} /> <span className={styles.weight} dir="ltr">{p.weight}%</span>
            </legend>
            {(['obtained', 'total'] as const).map((f) => {
              const problem = bad(p.key, f)
              const fid = `${id}-${p.key}-${f}`
              return (
                <div key={f} className={styles.field}>
                  <label htmlFor={fid} className={styles.label}>
                    <T k={f === 'obtained' ? 'Marks obtained' : 'Total marks'} />
                  </label>
                  <input
                    id={fid}
                    className={`${styles.input} ${problem ? styles.invalid : ''}`}
                    inputMode="decimal"
                    autoComplete="off"
                    maxLength={9}
                    value={entries[p.key][f]}
                    aria-invalid={problem ? true : undefined}
                    aria-describedby={problem ? `${fid}-e` : undefined}
                    onChange={(e) => set(p.key, f, e.target.value)}
                  />
                  {problem ? (
                    <span id={`${fid}-e`} className={styles.error}>
                      {t(MESSAGE[problem.code])}
                    </span>
                  ) : null}
                </div>
              )
            })}
          </fieldset>
        ))}
      </div>

      <div className={styles.result} role="status" aria-live="polite">
        {result.state === 'ok' ? (
          <>
            <p className={styles.big}>
              <T k="Aggregate" />: <strong dir="ltr">{result.percent.toFixed(2)}%</strong> {sample ? <SamplePill /> : null}
            </p>
            <ul className={styles.lines}>
              {result.lines.map((l) => (
                <li key={l.key}>
                  <T k={l.label} />: <span dir="ltr">{l.percent.toFixed(2)}% × {l.weight}% = {l.points.toFixed(2)}</span>
                </li>
              ))}
            </ul>
          </>
        ) : result.state === 'problems' ? (
          <p className={styles.hint}>
            <T k="Fix the marked fields to see the aggregate." />
          </p>
        ) : (
          <p className={styles.hint}>
            <T k="Your aggregate will appear here." />
          </p>
        )}
      </div>
    </section>
  )
}
