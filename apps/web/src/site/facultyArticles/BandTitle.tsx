'use client'

import { useI18n } from '../components/I18n'

/* The band heading. The English words are what the server draws; in Urdu the editor's Urdu words are used when there are any,
   otherwise the standard Urdu translation of the English words (the dictionary in site/content/i18n.ts), otherwise the English. */
export default function BandTitle({ en, ur }: { en: string; ur: string | null }) {
  const { lang, t } = useI18n()
  if (lang !== 'ur') return <>{en}</>
  const text = ur ?? t(en)
  return text !== en ? <span lang="ur">{text}</span> : <>{en}</>
}
