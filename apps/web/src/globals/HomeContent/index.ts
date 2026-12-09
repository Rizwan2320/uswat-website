import type { Access, GlobalConfig } from 'payload'

import { colourField as colour } from '../../collections/colourField'
import { hiddenFromEditors } from '../../governance/adminMenu'
import {
  ALUMNI_WORKS,
  alumniSlugValidate,
  dateUnlessSample,
  opensBeforeDeadline,
  HOME_READ_ROLES,
  ICON_LABELS,
  HOME_PORTALS,
  HOME_SLIDES,
  HOME_STATS,
  portalsCountValidate,
  FOOTER_LINKS,
  NAV_CHILDREN,
  NAV_ICONS,
  NAV_ITEMS,
  navCountValidate,
  phoneValidate,
  homeHrefValidate,
  portalHrefValidate,
  slidesCountValidate,
  SLIDE_ICONS,
  PORTAL_ICONS,
  STAT_ICONS,
  sourceUnlessSample,
} from '../../governance/homeContent'
import { STANDARD } from '../../governance/homePalette'
import { actorFromRequest } from '../../governance/roles'
import { homeAfterChange, homeBeforeChange, homeBeforeOperation } from './hooks'
import { layoutField } from './layout'

/**
 * Staff (and auditors) may read drafts. Everyone else, signed in or not, gets the published version
 * only: without this filter a request for `draft=true` returns the unpublished draft to anyone
 * (found by the test in tests/int/governance.homecontent.int.spec.ts, prediction P3z-c).
 */
const readHome: Access = ({ req }) => {
  const actor = actorFromRequest(req)
  if (actor.kind === 'user' && (HOME_READ_ROLES as readonly string[]).includes(actor.role))
    return true
  return { _status: { equals: 'published' } }
}

const iconOptions = (names: readonly string[]) =>
  names.map((value) => ({ value, label: ICON_LABELS[value] ?? value }))

const button = (name: 'primary' | 'secondary', label: string): GlobalConfig['fields'][number] => ({
  name,
  label,
  type: 'group',
  fields: [
    { name: 'label', label: 'Button text', type: 'text', required: true, localized: true },
    {
      name: 'href',
      label: 'Goes to',
      type: 'text',
      required: true,
      validate: homeHrefValidate,
      admin: {
        description:
          'A page on this site, starting with / (for example /academics), or a full address starting with https://',
      },
    },
    {
      name: 'icon',
      label: 'Icon',
      type: 'select',
      options: iconOptions(SLIDE_ICONS),
      admin: { description: 'Optional. A small picture beside the button text.' },
    },
  ],
})

/**
 * The home page, editable in the CMS (slice 3z onwards). The headline and the sentence under it were fixed
 * (owner decision 2026-11-07) until the owner asked for the whole landing page to be editable (2026-11-28). Drafts may be incomplete; the
 * rules in governance/homeContent.ts apply when it is published, by approvers and above.
 */
export const HomeContent: GlobalConfig = {
  slug: 'home-content',
  label: 'Home page content',
  admin: {
    // Not in a section of the menu: it has its own "Home Page" section, drawn by admin/HomeNav (slice 3bn). `false`
    // only keeps it out of Payload's list; the screen and its address are unchanged.
    group: false,
    // The home page is the web team's work, so heads, coordinators, editors and contributors do not see it in the
    // menu (slice 3as); admin, site manager and auditor do. Access rules are unchanged.
    hidden: hiddenFromEditors,
    description:
      'The home page: the order of its bands (Page layout, at the top), photographs, statistics, admissions bar, portal cards, the Vice Chancellor’s message, the headline text, the navigation menu, the top bar and footer (shown on every page) and colours.',
  },
  access: { read: readHome },
  versions: { max: 25, drafts: true },
  fields: [
    // first on the screen, so the order of the home page bands is the first thing a site manager sees (ADR-0040)
    layoutField,
    {
      name: 'slides',
      label: 'Slides',
      type: 'array',
      labels: { singular: 'Slide', plural: 'Slides' },
      maxRows: HOME_SLIDES.max,
      validate: slidesCountValidate,
      admin: {
        initCollapsed: true,
        description: `The photographs at the top of the home page, in this order. Each photograph shows with its two buttons. ${HOME_SLIDES.min} to ${HOME_SLIDES.max} slides, or none to keep the standard photographs.`,
      },
      fields: [
        {
          name: 'image',
          label: 'Photograph',
          type: 'upload',
          relationTo: 'media',
          required: true,
          admin: {
            description:
              'A landscape photograph at least 1600 pixels wide and under 4 MB. It needs alt text and a recorded rights status in the Media library before you can publish.',
          },
        },
        button('primary', 'First button'),
        button('secondary', 'Second button'),
      ],
    },
    {
      name: 'stats',
      label: 'Statistics',
      type: 'array',
      labels: { singular: 'Statistic', plural: 'Statistics' },
      minRows: HOME_STATS.min,
      maxRows: HOME_STATS.max,
      admin: {
        initCollapsed: true,
        description: `The figures in the statistics bar. ${HOME_STATS.min} to ${HOME_STATS.max}. Every figure needs a source and the date it was checked, or must be ticked as a sample.`,
      },
      fields: [
        { name: 'value', label: 'Number', type: 'number', required: true, min: 0 },
        {
          name: 'suffix',
          label: 'After the number',
          type: 'text',
          maxLength: 4,
          admin: { description: 'For example + . Optional.' },
        },
        { name: 'label', label: 'Label', type: 'text', required: true, localized: true },
        {
          name: 'icon',
          label: 'Icon',
          type: 'select',
          required: true,
          options: iconOptions(STAT_ICONS),
        },
        { name: 'sample', label: 'This is a sample figure', type: 'checkbox', defaultValue: false },
        {
          name: 'source',
          label: 'Where the figure comes from',
          type: 'text',
          validate: sourceUnlessSample,
        },
        {
          name: 'verifiedAt',
          label: 'Checked on',
          type: 'date',
          validate: dateUnlessSample,
          admin: { date: { pickerAppearance: 'dayOnly' } },
        },
      ],
    },
    {
      name: 'admissions',
      label: 'Admissions banner',
      type: 'group',
      admin: {
        description:
          'The green bar under the statistics. It counts down by itself: "Opens soon" before the first day, "Admissions Open, closes in N days" until the last day has passed, then "Closed" with the message below. Leave a field empty to keep the standard text.',
      },
      fields: [
        {
          name: 'session',
          label: 'Intake',
          type: 'text',
          maxLength: 40,
          admin: { description: 'For example: Fall 2026.' },
        },
        {
          name: 'opens',
          label: 'First day to apply',
          type: 'date',
          validate: opensBeforeDeadline,
          admin: {
            date: { pickerAppearance: 'dayOnly' },
            description:
              'Optional. Before this day (Pakistan time) the bar says "Opens soon" with the number of days left. Leave empty if applications are already open.',
          },
        },
        {
          name: 'deadline',
          label: 'Last day to apply',
          type: 'date',
          admin: {
            date: { pickerAppearance: 'dayOnly' },
            description:
              'The bar says Open until the end of this day (Pakistan time) and Closed after it. Empty means Closed.',
          },
        },
        {
          name: 'applyUrl',
          label: 'Apply Online link',
          type: 'text',
          validate: homeHrefValidate,
          admin: { description: 'Where the button goes while admissions are open.' },
        },
        {
          name: 'closedUrl',
          label: 'Link while closed',
          type: 'text',
          validate: homeHrefValidate,
          admin: {
            description: 'Where the "View Admissions" button goes while admissions are closed.',
          },
        },
        {
          name: 'closedDetail',
          label: 'Message while closed',
          type: 'text',
          localized: true,
          maxLength: 160,
        },
        {
          name: 'servicesHeading',
          label: 'Middle heading',
          type: 'text',
          localized: true,
          maxLength: 60,
          admin: { description: 'Shown above Undergraduate · Graduate · Postgraduate.' },
        },
      ],
    },
    {
      name: 'portals',
      label: 'Portal cards',
      type: 'array',
      maxRows: HOME_PORTALS.max,
      validate: portalsCountValidate,
      admin: {
        initCollapsed: true,
        description: `The cards under "University Portals and Services", in this order. ${HOME_PORTALS.min} to ${HOME_PORTALS.max} cards, or none to keep the standard cards.`,
      },
      labels: { singular: 'Card', plural: 'Cards' },
      fields: [
        {
          name: 'title',
          label: 'Title',
          type: 'text',
          required: true,
          localized: true,
          maxLength: 60,
        },
        {
          name: 'description',
          label: 'One line under the title',
          type: 'text',
          required: true,
          localized: true,
          maxLength: 120,
        },
        { name: 'href', label: 'Link', type: 'text', required: true, validate: portalHrefValidate },
        {
          name: 'icon',
          label: 'Icon',
          type: 'select',
          required: true,
          options: iconOptions(PORTAL_ICONS),
        },
      ],
    },
    {
      name: 'leadership',
      label: 'Vice Chancellor’s message',
      type: 'group',
      admin: {
        description:
          'The Vice Chancellor’s section on the home page and the full message in the window that opens from "Read Full Message". Leave a field empty to keep the standard text or photograph.',
      },
      fields: [
        {
          name: 'photo',
          label: 'Photograph',
          type: 'upload',
          relationTo: 'media',
          admin: {
            description:
              'A portrait cut out from its background (PNG or WebP with a transparent background) looks best on the home page. It needs alt text and a recorded rights status in the Media library before you can publish. Leave it empty to keep the standard photograph.',
          },
        },
        {
          name: 'name',
          label: 'Name',
          type: 'text',
          maxLength: 80,
          admin: { description: 'For example: Prof. Dr. Husnul Amin.' },
        },
        {
          name: 'role',
          label: 'Job title',
          type: 'text',
          maxLength: 120,
          admin: { description: 'For example: Vice Chancellor, University of Swat.' },
        },
        {
          name: 'quote',
          label: 'Opening shown on the page',
          type: 'textarea',
          maxLength: 700,
          admin: {
            description: 'The short passage in quotation marks next to the photograph. Usually the first lines of the message.',
          },
        },
        {
          name: 'paragraphs',
          label: 'Full message',
          type: 'array',
          labels: { singular: 'Paragraph', plural: 'Paragraphs' },
          maxRows: 40,
          admin: {
            initCollapsed: true,
            description:
              'The full message, one paragraph per row, in order. Leave it empty to keep the standard full message.',
          },
          fields: [
            { name: 'text', label: 'Paragraph', type: 'textarea', required: true, maxLength: 4000 },
          ],
        },
        {
          name: 'closing',
          label: 'Closing words',
          type: 'text',
          maxLength: 60,
          admin: { description: 'Shown above the name at the end. For example: With best regards,' },
        },
      ],
    },
    {
      name: 'hero',
      label: 'Headline text',
      type: 'group',
      admin: {
        description:
          'The words beside the photographs at the top of the home page. Leave a field empty to keep the standard words.',
      },
      fields: [
        {
          name: 'eyebrow',
          label: 'Small line above the headline',
          type: 'text',
          maxLength: 40,
          admin: { description: 'Capital letters work best. For example: UNIVERSITY OF SWAT.' },
        },
        {
          name: 'lineOne',
          label: 'Headline, first line',
          type: 'text',
          maxLength: 40,
          admin: { description: 'For example: Aspiring for' },
        },
        {
          name: 'lineTwo',
          label: 'Headline, second line',
          type: 'text',
          maxLength: 40,
          admin: { description: 'For example: Quality Education' },
        },
        {
          name: 'lineThree',
          label: 'Headline, third line',
          type: 'text',
          maxLength: 40,
          admin: { description: 'The words before the highlighted word. For example: with' },
        },
        {
          name: 'accent',
          label: 'Highlighted word',
          type: 'text',
          maxLength: 30,
          admin: {
            description: 'Shown in the gold colour at the end of the third line. For example: Relevance',
          },
        },
        {
          name: 'sub',
          label: 'Sentence under the headline',
          type: 'textarea',
          maxLength: 220,
        },
      ],
    },
    {
      name: 'topBar',
      label: 'Top bar',
      type: 'group',
      admin: {
        description:
          'The thin dark green bar at the top of every page. Leave a field empty to keep the standard text or link.',
      },
      fields: [
        {
          name: 'place',
          label: 'Place',
          type: 'text',
          maxLength: 80,
          admin: { description: 'For example: Swat, Khyber Pakhtunkhwa, Pakistan.' },
        },
        {
          name: 'established',
          label: 'Line beside the place',
          type: 'text',
          maxLength: 60,
          admin: { description: 'For example: Established in 2010.' },
        },
        {
          name: 'studentUrl',
          label: 'Student Portal link',
          type: 'text',
          validate: portalHrefValidate,
          admin: { description: 'Where the Student Portal link in the bar goes.' },
        },
        {
          name: 'facultyUrl',
          label: 'Faculty Portal link',
          type: 'text',
          validate: portalHrefValidate,
          admin: { description: 'Where the Faculty Portal link in the bar goes.' },
        },
      ],
    },
    {
      name: 'footer',
      label: 'Footer',
      type: 'group',
      admin: {
        description:
          'The dark green footer at the bottom of every page. Leave a field empty to keep the standard text or link. An address you enter here no longer carries the Sample tag.',
      },
      fields: [
        {
          name: 'tagline',
          label: 'Line under the university name',
          type: 'text',
          maxLength: 80,
        },
        {
          name: 'address',
          label: 'Address',
          type: 'text',
          maxLength: 120,
          admin: { description: 'For example: C.T. Road, Odigram, Swat, Khyber Pakhtunkhwa, Pakistan.' },
        },
        {
          name: 'phone',
          label: 'Telephone',
          type: 'text',
          validate: phoneValidate,
          admin: { description: 'For example: 0946-730510. The link that dials it is worked out for you.' },
        },
        {
          name: 'phoneNote',
          label: 'Whose telephone it is',
          type: 'text',
          maxLength: 60,
          admin: { description: 'Shown in brackets after the number. For example: Office of the Vice Chancellor.' },
        },
        { name: 'email', label: 'Email', type: 'email' },
        {
          name: 'facebook',
          label: 'Facebook link',
          type: 'text',
          validate: portalHrefValidate,
          admin: { description: 'The Facebook icon.' },
        },
        {
          name: 'youtube',
          label: 'YouTube link',
          type: 'text',
          validate: portalHrefValidate,
          admin: { description: 'The YouTube icon.' },
        },
        {
          name: 'linkedin',
          label: 'LinkedIn link',
          type: 'text',
          validate: portalHrefValidate,
          admin: { description: 'The LinkedIn icon.' },
        },
        {
          name: 'tiktok',
          label: 'TikTok link',
          type: 'text',
          validate: portalHrefValidate,
          admin: { description: 'The TikTok icon.' },
        },
        {
          name: 'mapUrl',
          label: 'Map link',
          type: 'text',
          validate: portalHrefValidate,
          admin: { description: 'Where "Find Us on Map" goes.' },
        },
        {
          name: 'quickLinks',
          label: 'Quick Links',
          type: 'array',
          labels: { singular: 'Link', plural: 'Links' },
          maxRows: FOOTER_LINKS.max,
          admin: { initCollapsed: true, description: 'The list under "Quick Links", in this order. Up to 8, or none to keep the standard links.' },
          fields: [
            { name: 'label', label: 'Text', type: 'text', required: true, maxLength: 40 },
            { name: 'href', label: 'Goes to', type: 'text', required: true, validate: portalHrefValidate },
          ],
        },
        {
          name: 'usefulLinks',
          label: 'Useful Links',
          type: 'array',
          labels: { singular: 'Link', plural: 'Links' },
          maxRows: FOOTER_LINKS.max,
          admin: { initCollapsed: true, description: 'The list under "Useful Links", in this order. Up to 8, or none to keep the standard links.' },
          fields: [
            { name: 'label', label: 'Text', type: 'text', required: true, maxLength: 40 },
            { name: 'href', label: 'Goes to', type: 'text', required: true, validate: portalHrefValidate },
          ],
        },
      ],
    },
    {
      name: 'navigation',
      label: 'Navigation menu',
      type: 'group',
      admin: {
        description:
          'The menu in the white bar at the top of every page (and in the phone menu). Add, remove and reorder items and their sub-links, and change the colours. Leave the list empty to keep the standard menu; once you add items, this list is the whole menu.',
      },
      fields: [
        colour('barColour', 'Bar colour', '#ffffff', 'The background of the menu bar. Standard: white.'),
        colour('textColour', 'Menu text colour', STANDARD.green, 'The menu words, their icons and the lines between. Standard: the deep green.'),
        colour('accentColour', 'Highlight colour', STANDARD.maroon, 'The line under the page you are on. Standard: maroon.'),
        {
          name: 'applyLabel',
          label: 'Apply button text',
          type: 'text',
          maxLength: 30,
          admin: { description: 'The gold button at the right of the bar. Standard: Apply Here.' },
        },
        {
          name: 'applyUrl',
          label: 'Apply button goes to',
          type: 'text',
          validate: portalHrefValidate,
          admin: { description: 'A page on this site starting with /, or a full address starting with https://' },
        },
        {
          name: 'items',
          label: 'Menu items',
          type: 'array',
          labels: { singular: 'Menu item', plural: 'Menu items' },
          maxRows: NAV_ITEMS.max,
          validate: navCountValidate,
          admin: {
            initCollapsed: true,
            description: `Drag the rows to reorder the menu. ${NAV_ITEMS.min} to ${NAV_ITEMS.max} items, or none to keep the standard menu.`,
          },
          fields: [
            { name: 'label', label: 'Text', type: 'text', required: true, maxLength: 40 },
            {
              name: 'href',
              label: 'Goes to',
              type: 'text',
              required: true,
              validate: portalHrefValidate,
              admin: { description: 'A page on this site starting with /, or a full address starting with https://' },
            },
            {
              name: 'hideExplore',
              label: 'Hide the "Explore All" row',
              type: 'checkbox',
              defaultValue: false,
              admin: { description: 'Tick this when the item has no page of its own to open.' },
            },
            {
              name: 'children',
              label: 'Sub-links',
              type: 'array',
              labels: { singular: 'Sub-link', plural: 'Sub-links' },
              maxRows: NAV_CHILDREN.max,
              admin: {
                initCollapsed: true,
                description: 'The links in the dropdown. With none, the item is a plain link.',
              },
              fields: [
                { name: 'label', label: 'Text', type: 'text', required: true, maxLength: 60 },
                {
                  name: 'href',
                  label: 'Goes to',
                  type: 'text',
                  required: true,
                  validate: portalHrefValidate,
                },
                {
                  name: 'icon',
                  label: 'Icon',
                  type: 'select',
                  options: iconOptions(NAV_ICONS),
                  defaultValue: 'document',
                },
              ],
            },
          ],
        },
      ],
    },
    {
      name: 'alumni',
      label: 'Our Alumni',
      type: 'group',
      admin: {
        description:
          'The "Our Alumni" cards on the home page and the page each card opens. Works you add here replace the sample works (and the Sample tag); with none, the samples stay. Enter only graduates who have agreed in writing to be shown, with their thesis or research confirmed by the department.',
      },
      fields: [
        {
          name: 'heading',
          label: 'Heading',
          type: 'text',
          maxLength: 60,
          admin: { description: 'Leave empty to keep "Our Alumni".' },
        },
        {
          name: 'intro',
          label: 'Sentence under the heading',
          type: 'textarea',
          maxLength: 200,
          admin: { description: 'Leave empty to keep the standard sentence.' },
        },
        {
          name: 'works',
          label: 'Alumni cards',
          type: 'array',
          labels: { singular: 'Alumni card', plural: 'Alumni cards' },
          maxRows: ALUMNI_WORKS.max,
          admin: {
            initCollapsed: true,
            description: `Up to ${ALUMNI_WORKS.max} works, in this order; drag to reorder. The first ${ALUMNI_WORKS.onHome} are the cards on the home page. Every work has its own page (abstract, keywords, full text) and all of them are listed on the Alumni research page.`,
          },
          fields: [
            {
              name: 'photo',
              label: 'Photograph',
              type: 'upload',
              relationTo: 'media',
              required: true,
              admin: {
                description:
                  'A portrait or landscape photograph. It needs alt text and a recorded rights status in the Media library before you can publish.',
              },
            },
            { name: 'name', label: 'Name', type: 'text', required: true, maxLength: 80 },
            {
              name: 'department',
              label: 'Department',
              type: 'text',
              maxLength: 120,
              admin: { description: 'For example: Department of Geology.' },
            },
            {
              name: 'year',
              label: 'Year',
              type: 'number',
              min: ALUMNI_WORKS.minYear,
              max: ALUMNI_WORKS.maxYear,
              admin: { step: 1, description: 'The year of graduation or of the thesis.' },
            },
            {
              name: 'title',
              label: 'Thesis or research title',
              type: 'text',
              required: true,
              maxLength: 200,
              admin: { description: 'The headline of the card.' },
            },
            {
              name: 'summary',
              label: 'One-sentence summary',
              type: 'textarea',
              maxLength: 300,
            },
            {
              name: 'link',
              label: 'Link to the full text',
              type: 'text',
              maxLength: 500,
              validate: portalHrefValidate,
              admin: {
                description:
                  'Where the full work lives: a repository, journal or PDF (https://…) or a page on this site (/…). It becomes the "Read the full work" button on the work’s own page. Leave empty if there is none.',
              },
            },
            {
              name: 'abstract',
              label: 'Abstract',
              type: 'array',
              labels: { singular: 'Paragraph', plural: 'Paragraphs' },
              maxRows: ALUMNI_WORKS.abstractMax,
              admin: {
                initCollapsed: true,
                description: 'The abstract on the work’s own page, one paragraph per row, in order.',
              },
              fields: [{ name: 'text', label: 'Paragraph', type: 'textarea', required: true, maxLength: 2000 }],
            },
            {
              name: 'keywords',
              label: 'Keywords',
              type: 'array',
              labels: { singular: 'Keyword', plural: 'Keywords' },
              maxRows: ALUMNI_WORKS.keywordsMax,
              admin: { initCollapsed: true, description: 'Short keywords shown under the abstract.' },
              fields: [{ name: 'word', label: 'Keyword', type: 'text', required: true, maxLength: 60 }],
            },
            {
              name: 'slug',
              label: 'Page address',
              type: 'text',
              maxLength: 80,
              validate: alumniSlugValidate,
              admin: {
                description:
                  'The last part of the work’s page address, /alumni/research/… Leave empty and it is made from the title when you save. Changing it changes the address.',
              },
            },
          ],
        },
      ],
    },
    {
      name: 'facultyArticles',
      label: 'Faculty articles wording',
      type: 'group',
      admin: {
        description:
          'The words around faculty articles: the heading of the band on the home page and the heading and sentence at the top of the Articles page. Leave a box empty to keep the standard words. The articles themselves are written and approved in the faculty portal.',
      },
      fields: [
        {
          name: 'bandTitle',
          label: 'Home page band heading',
          type: 'text',
          maxLength: 60,
          admin: { description: 'Standard: From our Faculty.' },
        },
        {
          name: 'bandTitleUr',
          label: 'Home page band heading (Urdu)',
          type: 'text',
          maxLength: 60,
          admin: { description: 'Shown when a visitor switches the site to Urdu. Empty: the standard Urdu words.' },
        },
        {
          name: 'pageTitle',
          label: 'Articles page heading',
          type: 'text',
          maxLength: 60,
          admin: { description: 'Standard: Articles.' },
        },
        {
          name: 'pageIntro',
          label: 'Articles page sentence',
          type: 'text',
          maxLength: 200,
          admin: {
            description:
              "Standard: Articles by the university's faculty, read and approved before they appear here. If you change it, keep it true: articles are approved before they appear.",
          },
        },
      ],
    },
    {
      name: 'colours',
      label: 'Colours',
      type: 'group',
      admin: {
        description:
          'Change the colours of the home page only. Leave a colour empty to keep the standard one. The darker and lighter shades are worked out for you.',
      },
      fields: [
        colour(
          'green',
          'Green',
          STANDARD.green,
          'The deep green: headings, the top bar, the footer and the page text.',
        ),
        colour(
          'yellow',
          'Yellow',
          STANDARD.yellow,
          'The gold: buttons, highlights and the accent words on green.',
        ),
        colour(
          'maroon',
          'Maroon',
          STANDARD.maroon,
          'The crest maroon: the Apply button, dates and small accents. Use a dark colour.',
        ),
        colour(
          'background',
          'Background',
          STANDARD.ivory,
          'The light page background (standard: warm ivory) and the slightly darker tint of the alternating sections. White cards and the menu bar keep their own colour. Pick a light colour; text on green keeps the same colour.',
        ),
        colour(
          'card',
          'Cards',
          STANDARD.card,
          'The white cards on the home page: the numbers strip, the portal cards, the news, notices, jobs and tenders cards, the news and events cards and the alumni cards. Text on them stays dark green, so pick a light colour.',
        ),
      ],
    },
  ],
  hooks: {
    beforeOperation: [homeBeforeOperation],
    beforeChange: [homeBeforeChange],
    afterChange: [homeAfterChange],
  },
}
