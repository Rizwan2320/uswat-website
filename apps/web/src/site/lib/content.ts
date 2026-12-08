import { homeEvents, homeFeeds, homeNews } from '../home/cms'
import { toEmergencyBanner } from '../home/emergencyMap'
import { cache } from 'react'

import { treatmentFor } from '../../governance/specialDays'
import { readEmergencyBanner } from '../home/emergencyContent'
import { toCampusStatus } from '../home/campusStatusMap'
import { readCampusStatus } from '../home/campusStatusContent'
import { toAdmissionsContact } from '../home/admissionsContactMap'
import { readAdmissionsContact } from '../home/admissionsContactContent'
import { readSpecialDays } from '../home/specialDaysContent'
import { toSpecialDays } from '../home/specialDaysMap'
import { readHomeContent } from '../home/homeContent'
import { toAdmissions, toApply, toFooter, toNav, navStyle, toHeroContent, toTopBar, toAlumni, toHeroSlides, toLeadership, toPortals, toStats, toFacultyWording } from '../home/homeMap'
import { DEFAULT_WORDING } from '../facultyArticles/wording'
import { toHomeLayout } from '../home/homeLayout'
import { admissions } from '../content/admissions'
import { alumniWorks } from '../content/alumni'
import { events } from '../content/events'
import { feeds } from '../content/feeds'
import { hero, heroSlides } from '../content/hero'
import { images } from '../content/images'
import { leadership } from '../content/leadership'
import { applyLink, footerQuick, footerUseful, nav } from '../content/nav'
import { news } from '../content/news'
import { portals } from '../content/portals'
import { site } from '../content/site'
import { stats } from '../content/stats'

/* Async getters over content/*. Notices, jobs, tenders, news and events come from published CMS records when there are any
   (home/cms.ts) and otherwise from the sourced files; slider photographs and statistics come from the published `home-content` global when it is complete (home/homeMap.ts); the rest still return the typed files. */
export async function getSite() { return site }
/** The emergency banner as it should be drawn right now, or null. The cache holds the document; the time check is made on each render. */
/** The campus status strip as it should be drawn right now, or null. The cache holds the document; the time check is made on each render. */
export async function getCampusStatus() { return toCampusStatus(await readCampusStatus(), new Date()) }
/** The "Ask admissions" WhatsApp button, or null when no confirmed number is published. */
export async function getAdmissionsContact() { return toAdmissionsContact(await readAdmissionsContact()) }
export async function getEmergencyBanner() { return toEmergencyBanner(await readEmergencyBanner(), new Date()) }
/**
 * What the special days draw right now (ribbon, greeting slides, popup, footer line, muted look). The list of days is
 * cached; which of them is active is decided from the clock on each render, once per request, so an ended day is never
 * drawn by the server and a day that has started is drawn as soon as the page is rebuilt (at most five minutes, or at
 * once when someone saves it).
 */
export const getSpecialTreatment = cache(async () => treatmentFor(toSpecialDays(await readSpecialDays()), new Date()))
export async function getNav() { return toNav(await readHomeContent(), nav) }
export async function getNavBar() {
  const doc = await readHomeContent()
  return { items: toNav(doc, nav), apply: toApply(doc, applyLink), style: navStyle(doc) }
}
export async function getTopBar() {
  return toTopBar(await readHomeContent(), {
    place: 'Swat, Khyber Pakhtunkhwa, Pakistan',
    established: site.established,
    studentUrl: site.portalLinks.student,
    facultyUrl: site.portalLinks.faculty,
  })
}
export async function getFooter() {
  return toFooter(await readHomeContent(), {
    tagline: site.tagline,
    address: site.address,
    phone: { display: site.phone.display, tel: site.phone.tel, note: site.phone.note },
    email: site.email.address,
    social: site.social,
    mapHref: site.mapHref,
    quick: footerQuick,
    useful: footerUseful,
  })
}
export async function getHero() {
  const doc = await readHomeContent()
  return { content: toHeroContent(doc, hero), slides: toHeroSlides(doc, heroSlides) }
}
export async function getStats() { return toStats(await readHomeContent(), stats) }
export async function getHomeColours() { return (await readHomeContent())?.colours ?? null }
/** Every alumni work (the editor's, or the samples) with the section's heading and sentence. */
export async function getAlumni() { return toAlumni(await readHomeContent(), alumniWorks) }
export async function getAlumniWorkBySlug(slug: string) {
  return (await getAlumni()).works.find((w) => w.slug === slug)
}
export async function getLeadership() { return toLeadership(await readHomeContent(), leadership, images.vc) }
export async function getAdmissions() { return toAdmissions(await readHomeContent(), admissions) }
/** The home band heading and the Articles page heading and sentence: the editor's words, or the standard ones. */
export async function getFacultyWording() { return toFacultyWording(await readHomeContent(), DEFAULT_WORDING) }
/** The home page bands in the order the website team chose, or null for the standard order. */
export async function getHomeLayout() { return toHomeLayout(await readHomeContent()) }
export async function getPortals() { return toPortals(await readHomeContent(), portals) }
export async function getFeeds() { return homeFeeds(feeds) }
export async function getNews() { return homeNews(news) }
export async function getEvents() { return homeEvents(events) }
