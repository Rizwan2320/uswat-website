'use client'

import { useI18n } from './I18n'

/* Words the website team typed in two languages. The server draws the English; when the visitor switches to Urdu the Urdu
   words are shown if there are any, otherwise the English stays. Used for the bands added in the CMS. */
export function Bi({ en, ur }: { en: string; ur: string | null }) {
  const { lang } = useI18n()
  return lang === 'ur' && ur ? <span lang="ur">{ur}</span> : <>{en}</>
}

/** The same for a text of several paragraphs. */
export function BiParas({ en, ur, className }: { en: string[]; ur: string[] | null; className?: string }) {
  const { lang } = useI18n()
  const showUr = lang === 'ur' && ur && ur.length > 0
  return (
    <>
      {(showUr ? ur : en).map((p, i) => (
        <p key={i} className={className} lang={showUr ? 'ur' : undefined}>
          {p}
        </p>
      ))}
    </>
  )
}
