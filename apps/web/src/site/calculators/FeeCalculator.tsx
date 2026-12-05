'use client'

import { useId, useState } from 'react'

import { T } from '../components/I18n'
import { SamplePill } from '../organisation/SamplePill'

import { isSample, type FeesConfig } from './config'
import { feeTotals, rupees } from './fee'
import styles from './Calculators.module.css'

/* Pick a programme, see what the first semester, the later ones and the whole programme cost. In the browser only. */
export default function FeeCalculator({ fees }: { fees: FeesConfig }) {
  const id = useId()
  const sample = isSample(fees.provenance)
  const [rowId, setRowId] = useState(fees.rows[0].id)
  const row = fees.rows.find((r) => r.id === rowId) ?? fees.rows[0]
  const f = feeTotals(row)
  const money = (n: number) => <span dir="ltr">{rupees(n)}</span>

  return (
    <section className={styles.card} aria-labelledby={`${id}-h`}>
      <div className={styles.cardHead}>
        <h2 id={`${id}-h`} className={styles.h}>
          <T k="Fee calculator" />
        </h2>
        {sample ? <SamplePill /> : null}
      </div>
      <p className={styles.lead}>
        <T k="Choose a programme to see what it costs." />
      </p>
      <div className={styles.field}>
        <label htmlFor={`${id}-p`} className={styles.label}>
          <T k="Programme" />
        </label>
        <select id={`${id}-p`} className={styles.input} value={rowId} onChange={(e) => setRowId(e.target.value)}>
          {fees.rows.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.result} role="status" aria-live="polite">
        <dl className={styles.dl}>
          <div><dt><T k="Admission fee (once, first semester)" /></dt><dd>{money(f.admission)}</dd></div>
          <div><dt><T k="Tuition (each semester)" /></dt><dd>{money(f.tuition)}</dd></div>
          <div><dt><T k="Other charges (each semester)" /></dt><dd>{money(f.other)}</dd></div>
        </dl>
        <p className={styles.big}>
          <T k="First semester" />: <strong>{money(f.first)}</strong> {sample ? <SamplePill /> : null}
        </p>
        {f.later !== null ? (
          <p className={styles.sub}>
            <T k="Each later semester" />: <strong>{money(f.later)}</strong>
          </p>
        ) : null}
        <p className={styles.sub}>
          <T k="Whole programme" /> ({f.semesters} <T k="semesters" />): <strong>{money(f.whole)}</strong>
        </p>
      </div>
    </section>
  )
}
