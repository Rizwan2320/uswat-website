/**
 * Request-level step that answers old university addresses (MIG-02, ADR-0012).
 *
 * A mapped address gets a real 301 to its new path, or a 410 where the old page is gone, before any
 * page renders. Trailing slashes are handled here too (next.config sets skipTrailingSlashRedirect),
 * so an old address ending in "/" is one hop, not two. Everything else passes through untouched.
 */
import { NextResponse, type NextRequest } from 'next/server'

import { resolveLegacy, type LegacyRules } from '@/legacy/routeMap'
import rules from '@/legacy/routeMap.generated.json'

/**
 * A NUL character (%00) in an address or query string reaches Postgres, which refuses it, and the visitor got a
 * 500 from every page and from the REST API (journey finding, slice 3az). No real address contains one.
 */
export const hasNul = (rawUrl: string): boolean => /%00/i.test(rawUrl)

/** A broken percent-escape in the path ("/about/%", "/news/%E0%A4%A") also ended as a 500 (journey finding F-1b). */
export const hasBrokenEscape = (rawUrl: string): boolean => {
  try {
    decodeURIComponent(new URL(rawUrl).pathname)
    return false
  } catch {
    return true
  }
}

export function proxy(request: NextRequest) {
  if (hasNul(request.url) || hasBrokenEscape(request.url)) {
    return new NextResponse('Bad request.\n', {
      status: 400,
      headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
    })
  }
  const { pathname, search } = request.nextUrl
  const hit = resolveLegacy(pathname, rules as LegacyRules)
  if (!hit) return NextResponse.next()

  if (hit.kind === 'gone') {
    return new NextResponse('This page is no longer available.\n', {
      status: 410,
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        'cache-control': 'public, max-age=3600',
        'x-robots-tag': 'noindex',
      },
    })
  }

  const target = new URL(hit.to + (hit.kind === 'redirect' ? '' : search), request.url)
  // 308 keeps the method for the framework's own slash redirect; 301 is the permanent move the plan names.
  const response = NextResponse.redirect(target, hit.kind === 'redirect' ? 301 : 308)
  if (hit.kind === 'redirect') response.headers.set('cache-control', 'public, max-age=3600')
  return response
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
