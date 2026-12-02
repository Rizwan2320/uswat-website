import { postType } from './postTypes'

/**
 * Notices may have no expiry. Without one they leave current lists after 90 days unless pinned
 * (LIF-02): public lists apply `currentWhere(now, NOTICE_LISTING)` from governance/lifecycle.ts.
 */
export const Notices = postType({
  slug: 'notices',
  singular: 'Notice',
  plural: 'Notices',
  academicLinks: true,
  // Display-only, so they are not in `extraContentFields`: pinning or unpinning is not a content edit.
  extraFields: [
    {
      type: 'collapsible',
      label: 'Show at the top',
      admin: { initCollapsed: true },
      fields: [
        {
          name: 'pinToTop',
          label: 'Show at the top of the list',
          type: 'checkbox',
          defaultValue: false,
          admin: {
            description:
              'Holds this notice at the top of the Notices list and the home page notices box, marked Pinned. Up to three are shown (the newest). This is not the same as "Keep in current lists".',
          },
        },
        {
          name: 'pinUntil',
          label: 'Keep at the top until',
          type: 'date',
          admin: {
            date: { pickerAppearance: 'dayAndTime' },
            condition: (_data, siblingData) => siblingData?.pinToTop === true,
            description:
              'Optional (Pakistan time). After this time the notice goes back to its normal place by itself. Leave empty to keep it at the top until you untick the box.',
          },
        },
      ],
    },
  ],
})

export const NOTICE_LISTING = { ageOutDays: 90, dateField: 'publishedAt' } as const
