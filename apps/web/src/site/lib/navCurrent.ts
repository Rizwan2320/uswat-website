/**
 * Whether a navigation link points at the page being shown. Pure, so the desktop menu and the phone menu share one rule.
 * Exact match only (a trailing slash, a query or a hash on the link does not matter), so "Home" is marked on the home page
 * and on no other page. External links are never the current page.
 */
export function isCurrentPath(href: string, pathname: string | null | undefined, external = false): boolean {
  if (external || !pathname || !href.startsWith('/') || href.startsWith('//')) return false
  const clean = (p: string) => {
    const bare = p.split(/[?#]/)[0] ?? ''
    return bare.length > 1 ? bare.replace(/\/+$/, '') : bare || '/'
  }
  return clean(href) === clean(pathname)
}
