import type { Provenance } from './types'

const VERIFIED_AT = '2026-11-06' // crawl date of the public site

export const site = {
  name: 'University of Swat',
  nameCaps: 'UNIVERSITY OF SWAT',
  /** Replaces the mockup's "Striving for Academic Excellence" (user decision, 2026-11-07). */
  tagline: 'Aspiring for Quality Education with Relevance',
  /** Shown in the top utility bar (owner request 2026-11-08). Source: uswat.edu.pk home page, "established in the year 2010", crawled 2026-11-06. */
  established: 'Established in 2010',
  /** Small line under the name in the header logo (the tagline itself is in the top bar, hero and footer).
   *  Source: https://uswat.edu.pk/ home page, "established in the year 2010", crawled 2026-11-06. */
  logoLine: 'Established 2010',
  url: process.env.NEXT_PUBLIC_SITE_URL ?? 'https://uswat-website.vercel.app',
  /** Address as drawn in the mockup. The public site names Charbagh for the main campus, so this one is unconfirmed. */
  address: {
    line: 'C.T. Road, Odigram, Swat, Pakistan',
    footerLine: 'C.T. Road, Odigram, Swat, Khyber Pakhtunkhwa, Pakistan',
    // TODO(content): Odigram (mockup) vs Charbagh (https://uswat.edu.pk/category/latestnews/page/19/) is an open conflict.
    sample: true,
  } satisfies { line: string; footerLine: string } & Provenance,
  /** PS to the Vice Chancellor landline, from https://uswat.edu.pk/vc-office/ . The mockup's number is not used. */
  phone: {
    display: '0946-730510',
    tel: '+92946730510',
    note: 'Office of the Vice Chancellor',
    source: 'https://uswat.edu.pk/vc-office/',
    verifiedAt: VERIFIED_AT,
  },
  /** Website contact shown on the public home page. */
  email: {
    address: 'webmaster@uswat.edu.pk',
    source: 'https://uswat.edu.pk/',
    verifiedAt: VERIFIED_AT,
  },
  social: [
    { id: 'facebook', label: 'Facebook', href: 'https://www.facebook.com/universityofswat/' },
    { id: 'youtube', label: 'Campus TV on YouTube', href: 'https://www.youtube.com/@Campus_Tv_UoS' },
    { id: 'linkedin', label: 'LinkedIn', href: 'https://www.linkedin.com/company/university-of-swat1/' },
    { id: 'tiktok', label: 'TikTok', href: 'https://www.tiktok.com/@universityofswat2010' },
  ],
  /** Swat valley, used for the map link only. TODO(content): replace with the verified campus pin. */
  mapHref: 'https://www.openstreetmap.org/search?query=University%20of%20Swat',
  portalLinks: {
    /** Campus Management System (host crawled 2026-11-06, see portals.ts). TODO(content): confirm the landing page the university wants here. */
    /** This site's own admin (Payload sign-in). Shown as "ADMIN" in the top bar (owner, 2026-12-06). */
    admin: '/admin',
    /** The university's Campus Management System home page (owner, 2026-12-06). The Student Portal link goes to its sign-in page. */
    cms: 'https://cms1.uswat.edu.pk/',
    student: 'https://cms1.uswat.edu.pk/web/login',
    /** The Faculty Portal link opens the public people directory, which carries the sign-in button (owner, 2026-11-24). */
    faculty: '/people',
    /** Sample faculty portal sign-in (own Vercel project, ADR-0020). TODO(content): move to the university's own subdomain once DNS is set. */
    facultySignIn: 'https://uswat-faculty-portal.vercel.app/portal/sign-in',
  },
} as const
