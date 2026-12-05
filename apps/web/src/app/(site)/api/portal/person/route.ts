/* POST /api/portal/person: the faculty portal asks whether a People page exists and which department it is in (ADR-0036).
   Same rules as /api/portal/publish: no secret set, bad or old signature or bad body answer the same empty 404, so the address
   reveals nothing to anyone who cannot sign. A signed question about an unknown page is answered { found: false }. */
import configPromise from '@payload-config'
import { getPayload } from 'payload'

import { parsePersonQuery } from '@/modules/portal/bridge/personLookup'
import { personDepartment } from '@/modules/portal/bridge/personRecord'
import { verifyRequest } from '@/modules/portal/bridge/signing'

export const dynamic = 'force-dynamic'
const MAX_BODY = 1000
const notFound = () => new Response(null, { status: 404 })

export async function POST(req: Request) {
  const secret = process.env.PORTAL_BRIDGE_SECRET
  if (!secret) return notFound()
  if (Number(req.headers.get('content-length') ?? 0) > MAX_BODY) return notFound()
  const body = await req.text()
  if (body.length > MAX_BODY || !verifyRequest(secret, body, req.headers)) return notFound()
  let raw: unknown
  try {
    raw = JSON.parse(body)
  } catch {
    return notFound()
  }
  const query = parsePersonQuery(raw)
  if (!query) return notFound()
  const payload = await getPayload({ config: configPromise })
  return Response.json(await personDepartment(payload, query.subject), { headers: { 'cache-control': 'no-store' } })
}
