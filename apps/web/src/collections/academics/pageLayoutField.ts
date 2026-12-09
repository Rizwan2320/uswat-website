import type { Field } from 'payload'

import { bandsValidateFor, builtInBlock, cardsBand, pictureBand, textBand } from '../../globals/HomeContent/layout'
import {
  DEPARTMENT_BAND_LABELS,
  PROGRAMME_BAND_LABELS,
  type PageKind,
} from '../../site/academics/pageLayout'
import { MAX_BANDS } from '../../site/home/homeLayout'

/* The order of the sections on a department page or a programme page (ADR-0041). Same blocks as the home page; only the list of
   built-in sections differs. The group is a content field of the page, so a change goes through review like the rest of the page. */
export const pageLayoutField = (kind: PageKind): Field => {
  const labels: Record<string, string> = kind === 'department' ? DEPARTMENT_BAND_LABELS : PROGRAMME_BAND_LABELS
  return {
    name: 'layout',
    label: 'Page layout',
    type: 'group',
    admin: {
      description:
        'The sections of this page, below the banner. Leave the list empty for the standard page. To change it, add every section you want, in the order you want. A section you leave out is hidden. You can also add a text, picture or cards section of your own.',
    },
    fields: [
      {
        name: 'bands',
        label: 'Sections',
        type: 'blocks',
        blocks: [builtInBlock(labels), textBand, pictureBand, cardsBand],
        maxRows: MAX_BANDS,
        admin: { initCollapsed: true },
        validate: bandsValidateFor(labels),
      },
    ],
  }
}
