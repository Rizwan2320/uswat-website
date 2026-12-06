import { postgresAdapter } from '@payloadcms/db-postgres'
import sharp from 'sharp'
import path from 'path'
import { buildConfig, PayloadRequest } from 'payload'
import { fileURLToPath } from 'url'
import { en } from 'payload/i18n/en'
import { forCoordinators } from './governance/adminMenu'
import { completeUrdu, urAdminLanguage, urTranslations } from './i18n/ur'

import { AffiliatedColleges } from './collections/AffiliatedColleges'
import { ArticleTags } from './collections/ArticleTags'
import { AuditLogs } from './collections/AuditLogs'
import { Campuses } from './collections/Campuses'
import { SpecialDays } from './collections/SpecialDays'
import { Departments } from './collections/Departments'
import { FacultyGroups } from './collections/FacultyGroups'
import { Offices } from './collections/Offices'
import { Articles } from './collections/Articles'
import { People } from './collections/People'
import { Programmes } from './collections/Programmes'
import { ContactDirectory } from './collections/ContactDirectory'
import { Events } from './collections/Events'
import { Jobs } from './collections/Jobs'
import { MeritLists } from './collections/MeritLists'
import { Categories } from './collections/Categories'
import { Media } from './collections/Media'
import { Notices } from './collections/Notices'
import { Pages } from './collections/Pages'
import { Tenders } from './collections/Tenders'
import { Posts } from './collections/Posts'
import { Users } from './collections/Users'
import { Footer } from './Footer/config'
import { AdmissionCalculators } from './globals/AdmissionCalculators'
import { AdmissionsContact } from './globals/AdmissionsContact'
import { CampusStatus } from './globals/CampusStatus'
import { EmergencyBanner } from './globals/EmergencyBanner'
import { HomeContent } from './globals/HomeContent'
import { Header } from './Header/config'
import { plugins } from './plugins'
import { canRunJobs } from './governance/jobAccess'
import { lifecycleSweepTask } from './governance/jobs'
import { governancePlugin } from './governance/plugin'
import { folderAccessOverride, GLOBAL_ACCESS } from './governance/staffAccess'
import { defaultLexical } from '@/fields/defaultLexical'
import { getServerSideURL } from './utilities/getURL'
import { env } from './env'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

const built = buildConfig({
  admin: {
    components: {
      // The message above the sign-in form.
      beforeLogin: ['@/components/BeforeLogin'],
      // The university crest and name on the sign-in page and in the menu (slice 3u).
      graphics: { Icon: '@/admin/Brand/Icon', Logo: '@/admin/Brand/Logo' },
      // The editor dashboard (CMS-09): my drafts, review queue, expiring soon, stale, needs alt.
      // Operations (3v): sweep status and work by office, for admin, site manager and auditor only.
      beforeDashboard: ['@/admin/EditorDashboard', '@/admin/OperationsPanel'],
      // The crest and name (slice 3aw), then your own page: one link at the top of the menu for a head and a coordinator (slice 3as).
      beforeNavLinks: ['@/admin/NavBrand', '@/admin/NavHome', '@/admin/PageNav', '@/admin/HomeNav'],
      // Accounts is the last section, after all the others (slice 3bn).
      afterNavLinks: ['@/admin/AccountsNav', '@/admin/NavFoot'],
      // "You are...": who you are and what that means, on every screen (slice 3ai).
      // Back and Sign out, always visible (slice 3ap).
      header: ['@/admin/TopBar', '@/admin/RoleBanner'],
    },
    importMap: {
      baseDir: path.resolve(dirname),
    },
    // The browser tab (slice 3u).
    meta: {
      titleSuffix: ' | University of Swat CMS',
      description: 'Content management for the University of Swat website.',
      icons: [{ rel: 'icon', type: 'image/png', url: '/images/crest.png' }],
    },
    user: Users.slug,
    // Light only. The public site has no dark theme and the admin must look like it (owner decision, 2026-11-20).
    theme: 'light',
    // The built-in picture, not Gravatar: no email hash is sent to a third party and no broken image shows offline.
    avatar: 'default',
    livePreview: {
      breakpoints: [
        {
          label: 'Mobile',
          name: 'mobile',
          width: 375,
          height: 667,
        },
        {
          label: 'Tablet',
          name: 'tablet',
          width: 768,
          height: 1024,
        },
        {
          label: 'Desktop',
          name: 'desktop',
          width: 1440,
          height: 900,
        },
      ],
    },
  },
  // This config helps us configure global or default features that the other editors can inherit
  editor: defaultLexical,
  db: postgresAdapter({
    pool: { connectionString: env.DATABASE_URL },
    // Schema changes ship as reviewed migrations with a down step (plan MIG-04).
    // Never rely on dev-mode push: it prompts interactively when columns move.
    push: false,
    migrationDir: path.resolve(dirname, 'migrations'),
  }),
  // Locales are fixed before any data exists. Adding or renaming them later forces
  // risky column moves (see docs/evidence/G0/spike-report.md item 6).
  i18n: {
    fallbackLanguage: 'en',
    // Urdu is not one of Payload's accepted admin languages, so the type is cast (see src/i18n/ur.ts).
    supportedLanguages: { en, ur: urAdminLanguage } as never,
    translations: {
      ...({ ur: urTranslations } as object),
      en: {
        version: {
          // Payload labels the button "Publish changes" even for a page never published. The status box
          // says what it does in the sentence above it; the button just says Publish (3an).
          publishChanges: 'Publish',
        },
        error: {
          // Payload's own text says "you must be logged in" even to a signed-in auditor who may only read.
          unauthorized:
            'Not allowed. You are signed out, or your role does not let you do this. Sign in again, or ask the site manager if you think it should.',
        },
      },
    },
  },
  localization: {
    locales: [
      { label: 'English', code: 'en' },
      { label: 'Urdu', code: 'ur', rtl: true },
    ],
    defaultLocale: 'en',
    fallback: true,
  },
  // A coordinator sees only their programme page(s), media, news, notices and events in the menu (slices 3am, 3at). A head's and a coordinator's own
  // page is a link at the top (slice 3as); the Department and Programme list entries are hidden by a style rule, not here.
  // The order here is the order of the menu sections: Payload lists a section where its first entry appears (slice 3bn).
  // Whole Site (what shows on every page: header, footer, banner, special days) comes first, then Content, Announcements,
  // Organisation, Admissions, Administration; Accounts is drawn last by AccountsNav.
  collections: [
    SpecialDays,
    Pages,
    Posts,
    Media,
    Categories,
    ArticleTags,
    Notices,
    Events,
    Jobs,
    Tenders,
    Departments,
    Programmes,
    FacultyGroups,
    Offices,
    Campuses,
    People,
    AffiliatedColleges,
    ContactDirectory,
    MeritLists,
    Users,
    Articles,
    AuditLogs,
  ].map(forCoordinators),
  cors: [getServerSideURL()].filter(Boolean),
  globals: [HomeContent, EmergencyBanner, CampusStatus, Header, Footer, AdmissionsContact, AdmissionCalculators].map(forCoordinators),
  plugins: [...plugins, governancePlugin],
  // Write paths go through REST and the admin only, where draft versus unpublish is visible to
  // the policy hook (docs/adr/0010). Nothing in the site uses GraphQL.
  graphQL: { disable: true },
  folders: { collectionOverrides: [folderAccessOverride] },
  secret: env.PAYLOAD_SECRET,
  sharp,
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  jobs: {
    access: {
      run: ({ req }: { req: PayloadRequest }): boolean => canRunJobs(req, env.CRON_SECRET),
    },
    tasks: [lifecycleSweepTask],
    // Keep finished runs: the Operations panel reads them. The sweep prunes its own old runs.
    deleteJobOnComplete: false,
  },
})

// Payload adds the job-stats global while sanitising, after plugins have run, so its access rule
// is applied to the finished config here (see staffAccess.ts).
export default built.then((config) => {
  const stats = config.globals?.find((g) => g.slug === 'payload-jobs-stats')
  if (stats) stats.access = { ...stats.access, ...GLOBAL_ACCESS['payload-jobs-stats'] }
  completeUrdu(config)
  return config
})
