import { NextResponse } from 'next/server'

import { getArticle } from '@/site/articles/queries'
import { buildIcs, icsFileName } from '@/site/events/calendar'
import { getServerSideURL } from '@/utilities/getURL'

export const revalidate = 300

/* The event as a calendar file. Read with no login and no draft mode, so only a published event can ever be served. */
export async function GET(_req: Request, { params }: { params: Promise<{ slug?: string }> }) {
  let slug = (await params).slug ?? ''
  try {
    slug = decodeURIComponent(slug)
  } catch {
    /* keep the raw value */
  }
  const doc = await getArticle('events', slug, { draftModeOn: false, headers: new Headers() })
  const startISO = typeof doc?.startsAt === 'string' ? doc.startsAt : null
  if (!doc || !startISO || Number.isNaN(Date.parse(startISO))) return new NextResponse('Not found', { status: 404 })
  const gov = doc.governance as { expireAt?: string | null; status?: string | null } | null | undefined
  if (gov?.status === 'archived') return new NextResponse('Not found', { status: 404 })
  const base = getServerSideURL().replace(/\/+$/, '')
  const body = buildIcs(
    {
      uid: `event-${String(doc.id)}@${new URL(base).hostname}`,
      title: String(doc.title ?? 'Event'),
      startISO,
      endISO: typeof gov?.expireAt === 'string' ? gov.expireAt : null,
      venue: typeof doc.venue === 'string' ? doc.venue : null,
      description: typeof doc.excerpt === 'string' ? doc.excerpt : null,
      url: `${base}/events/${encodeURIComponent(String(doc.slug ?? slug))}`,
    },
    new Date(),
  )
  return new NextResponse(body, {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="${icsFileName(String(doc.slug ?? slug))}"`,
    },
  })
}
