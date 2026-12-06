import type { Field } from 'payload'

import { STANDARD } from '../../governance/homePalette'
import { colourField } from '../colourField'

/**
 * The colours of one page, for its head or coordinator (slice 3bp): the same five settings, with the same picker, as the
 * home page's Colours. Chosen colours apply to the body of this page only; the menu bar and footer of the site keep
 * their usual colours. A colour left empty keeps the standard one (src/governance/homePalette.ts).
 */
export const pageColoursField: Field = {
  name: 'colours',
  label: 'Colours',
  type: 'group',
  admin: {
    description:
      'Change the colours of this page only. Leave a colour empty to keep the standard one. The darker and lighter shades are worked out for you. The menu bar and the footer of the site keep their usual colours.',
  },
  fields: [
    colourField(
      'green',
      'Green',
      STANDARD.green,
      'The deep green: headings, the banner at the top of the page and the page text.',
    ),
    colourField(
      'yellow',
      'Yellow',
      STANDARD.yellow,
      'The gold: buttons, highlights and the accent words on green.',
    ),
    colourField(
      'maroon',
      'Maroon',
      STANDARD.maroon,
      'The crest maroon: dates and small accents. Use a dark colour.',
    ),
    colourField(
      'background',
      'Background',
      STANDARD.ivory,
      'The light page background (standard: warm ivory) and the slightly darker tint of the alternating sections. Pick a light colour; text on green keeps the same colour.',
    ),
    colourField(
      'card',
      'Cards',
      STANDARD.card,
      'The white cards on this page: the numbers, the head and coordinator cards, the programme and course cards, the questions and the alumni cards. Text on them stays dark green, so pick a light colour.',
    ),
  ],
}
