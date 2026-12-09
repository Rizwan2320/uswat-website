'use client'
import { useDocumentInfo, useRowLabel } from '@payloadcms/ui'

import { DEPARTMENT_BAND_LABELS, PROGRAMME_BAND_LABELS } from '@/site/academics/pageLayout'
import { BUILT_IN_LABELS } from '@/site/home/homeLayout'

const KIND: Record<string, string> = { textBand: 'Text', pictureBand: 'Picture', cardsBand: 'Cards' }

/** The name of a section in the Page layout list, so the list can be reordered without opening every row (ADR-0040, ADR-0041). */
export const BandRowLabel = () => {
  const { collectionSlug } = useDocumentInfo()
  const names: Record<string, string> =
    collectionSlug === 'departments' ? DEPARTMENT_BAND_LABELS : collectionSlug === 'programmes' ? PROGRAMME_BAND_LABELS : BUILT_IN_LABELS
  const row = useRowLabel<{ blockType?: string; band?: string; heading?: string }>()
  const d = row?.data
  const n = row?.rowNumber !== undefined ? `${row.rowNumber + 1}. ` : ''
  const text =
    d?.blockType === 'builtIn'
      ? (d.band && names[d.band]) || 'Choose a section'
      : `${KIND[d?.blockType ?? ''] ?? 'Section'}${d?.heading ? `: ${d.heading}` : ' (add a heading)'}`
  return <div>{`${n}${text}`}</div>
}
