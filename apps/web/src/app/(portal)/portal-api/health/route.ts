/** Is the portal on and its database reachable? Answers only {"ok":true|false}. 404 when the portal is off. */
import { readPortalConfig } from '@/modules/identity/config'
import { getIdentityPool } from '@/modules/identity/db'
import { createHealthHandler } from '@/modules/portal/demo/health'

export const dynamic = 'force-dynamic'

export const GET = createHealthHandler({
  enabled: () => readPortalConfig(process.env).enabled,
  ping: async () => {
    const config = readPortalConfig(process.env)
    if (!config.enabled) throw new Error('off')
    await getIdentityPool(config.databaseUrl).query('select 1')
  },
})
