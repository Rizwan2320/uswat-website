import { effectiveTheme } from '../../governance/specialDays'
import type { GreetingSlide } from '../content/hero'
import { getHero, getSpecialTreatment } from '../lib/content'
import HeroCarousel from './HeroCarousel'
import styles from './Hero.module.css'

/* Hero section shell (server). HeroCarousel (client): photos on one side, static headline on the other; the photo and the two buttons rotate together. The bottom wave is inline SVG. */
export default async function Hero() {
  const { content, slides } = await getHero()
  // Special days put their greeting slides first (governance/specialDays.ts); with none active this list is empty and the hero is unchanged.
  const treatment = await getSpecialTreatment()
  const greetings: GreetingSlide[] = treatment.slides.map(({ day, level, until }) => ({
    id: day.id,
    level,
    headline: day.headline ?? '',
    message: day.message ?? '',
    image: day.photo,
    theme: effectiveTheme(level, day.theme),
    cta: day.cta,
    only: Boolean(day.greetingOnly),
    until,
  }))
  return (
    <section className={styles.hero} aria-label="Welcome" aria-roledescription="carousel">
      <HeroCarousel content={content} slides={slides} greetings={greetings} />
      <svg className={styles.wave} viewBox="0 0 1440 90" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <path d="M0 52C220 8 470 8 720 38s520 40 720-6V90H0Z" fill="var(--gold)" />
        <path d="M0 66C240 26 480 28 720 54s500 30 720-8V90H0Z" fill="var(--ivory)" />
      </svg>
    </section>
  )
}
