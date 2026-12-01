import type { EffectiveTheme } from '../../governance/specialDays'
import { images } from './images'
import { site } from './site'
import type { SiteImage } from './types'

const U = 'https://uswat.edu.pk'

type Cta = { label: string; href: string; icon?: 'cap' | 'document' | 'book' | 'calendar' | 'people' | 'badge' }

export type HeroSlide = { image: SiteImage; primary: Cta; secondary: Cta }

/** A greeting slide for a special day (governance/specialDays.ts). It carries its own words; the picture is optional. */
export type GreetingSlide = {
  id: string | number
  level: 'major' | 'standard' | 'quiet'
  headline: string
  message: string
  image: SiteImage | null
  /** The festive look (a quiet day is always calm: no ornaments). */
  theme: EffectiveTheme | null
  /** One optional button. */
  cta: { label: string; href: string } | null
  /** Show only the greeting in the hero while the day lasts (the normal slides are hidden, and come back at the end). */
  only: boolean
  /** Milliseconds since 1970 after which the slide goes away without a reload. */
  until: number
}

export type HeroContent = {
  eyebrow: string
  /** Headline lines; `accent` is the part set in gold. Together they spell the tagline. */
  lines: { text: string; accent?: string }[]
  sub: string
}

/* Layout: photographs on one side, the text on the other. The headline (the tagline) and the sub line did not change
   (user decision 2026-11-07: "sticky, not changing") until the owner asked for them to be editable in the admin (2026-11-28); these are the standard words the page keeps when the admin fields are empty. The photograph AND the two buttons change together, one slide
   every 7 seconds (user decisions 2026-11-08: 5 s was too fast, 10 s too slow). Buttons point at the main things: programs, admissions, scholarships, research, campus life, news. Every destination is a real uswat.edu.pk page already used in nav.ts. Labels are short so each pair stays on one row beside the photo. */
export const hero: HeroContent = {
  eyebrow: 'UNIVERSITY OF SWAT',
  lines: [{ text: 'Aspiring for' }, { text: 'Quality Education' }, { text: 'with ', accent: 'Relevance' }],
  sub: 'Join a vibrant academic community committed to excellence, innovation and service to society.',
}

// Guard: the headline must spell the tagline exactly.
if (hero.lines.map((l) => l.text + (l.accent ?? '')).join(' ') !== site.tagline) {
  throw new Error('hero headline must equal site.tagline')
}

export const heroSlides: HeroSlide[] = [
  {
    image: images.heroSlides[0]!,
    primary: { label: 'Explore Programs', href: '/academics', icon: 'cap' },
    secondary: { label: 'Admissions Fall 2026', href: `${U}/2026/10/undergraduate-admissions-fall-2026-phase-ii/`, icon: 'document' },
  },
  {
    image: images.heroSlides[1]!,
    primary: { label: 'Apply Online', href: 'https://cms1.uswat.edu.pk/admission/program/list', icon: 'document' },
    secondary: { label: 'Scholarships', href: `${U}/2026/11/kpef-merit-cum-inaffordability-scholarship-scheme-2025-26/`, icon: 'badge' },
  },
  {
    image: images.heroSlides[2]!,
    primary: { label: 'Research', href: '/research', icon: 'book' },
    secondary: { label: 'Digital Library', href: 'http://www.digitallibrary.edu.pk/uniofswat.html', icon: 'book' },
  },
  {
    image: images.heroSlides[3]!,
    primary: { label: 'Campus Life', href: '/campuses/main', icon: 'people' },
    secondary: { label: 'Student Services', href: `${U}/campus-management-system-uswat/`, icon: 'document' },
  },
  {
    image: images.heroSlides[4]!,
    primary: { label: 'Latest News', href: '/news', icon: 'document' },
    secondary: { label: 'Upcoming Events', href: '/events', icon: 'calendar' },
  },
  {
    image: images.heroSlides[5]!,
    primary: { label: 'About University', href: '/about', icon: 'book' },
    secondary: { label: 'Main Campus', href: '/campuses/main', icon: 'people' },
  },
  {
    image: images.heroSlides[6]!,
    primary: { label: 'Alumni', href: '/administration/alumni', icon: 'people' },
    secondary: { label: 'Affiliated Colleges', href: `${U}/public-sector-affiliated-colleges/`, icon: 'badge' },
  },
]
