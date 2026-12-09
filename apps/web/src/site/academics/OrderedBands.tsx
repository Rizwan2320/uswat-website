import { Fragment, type ReactNode } from 'react'

import CustomPageBand from './CustomPageBand'
import { isStandard, type PageLayout } from './pageLayout'

/**
 * The sections of a department or programme page, in the order its head or coordinator chose (ADR-0041).
 * No list saved, or a list that is exactly today's page: the sections are drawn as they always were, each with its own background.
 * Any other list: the sections come in that order and the tinted background alternates down the page, so two tinted sections never meet.
 */
export default function OrderedBands<B extends string>({
  layout,
  ids,
  defaultTint,
  sections,
}: {
  layout: PageLayout<B> | null
  ids: readonly B[]
  defaultTint: Record<B, boolean>
  sections: Record<B, (tint: boolean) => ReactNode>
}) {
  if (!layout || isStandard(layout, ids)) {
    return (
      <>
        {ids.map((id) => (
          <Fragment key={id}>{sections[id](defaultTint[id])}</Fragment>
        ))}
      </>
    )
  }
  return (
    <>
      {layout.map((b, i) =>
        b.kind === 'builtIn' ? (
          <Fragment key={b.band}>{sections[b.band](i % 2 === 0)}</Fragment>
        ) : (
          <CustomPageBand key={b.id} band={b} tint={i % 2 === 0} />
        ),
      )}
    </>
  )
}
