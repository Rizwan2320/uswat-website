/**
 * The portal's health answer (FP-29): is the portal switched on and can it reach its database. It returns no data about anyone, no error
 * text and no version; only `ok`. 404 when the portal is off (as every other portal route), 503 when the database does not answer in time.
 */
export type HealthDeps = { enabled: () => boolean; ping: () => Promise<void>; timeoutMs?: number }

const HEADERS = { 'content-type': 'application/json', 'cache-control': 'no-store' } as const

export function createHealthHandler(deps: HealthDeps): () => Promise<Response> {
  return async () => {
    if (!deps.enabled()) return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } })
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      await Promise.race([
        deps.ping(),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error('timeout')), deps.timeoutMs ?? 8000)
        }),
      ])
      return new Response(JSON.stringify({ ok: true }), { status: 200, headers: HEADERS })
    } catch {
      return new Response(JSON.stringify({ ok: false }), { status: 503, headers: HEADERS })
    } finally {
      if (timer) clearTimeout(timer)
    }
  }
}
