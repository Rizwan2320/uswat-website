/**
 * Read-only readiness check for a deployed or local portal, to run shortly before a demo.
 *   npx tsx scripts/portal-predemo.ts [origin]        (default: PORTAL_ORIGIN, else the local dev address)
 * It sends GET requests only, no credentials, and prints PASS / WARN / FAIL per check, then READY or NOT READY (exit code 1).
 */
import { acceptableOrigin, runChecks, summarise } from '../src/modules/portal/demo/predemo'

async function main(): Promise<void> {
  const raw = process.argv[2] ?? process.env.PORTAL_ORIGIN ?? 'http://localhost:3000'
  const origin = acceptableOrigin(raw)
  if (!origin) {
    console.error(`Not an address I will check: ${raw}. Give an https address (or http://localhost), without a path.`)
    process.exit(2)
  }
  console.log(`Checking ${origin.origin} at ${new Date().toISOString()}\n`)
  const result = summarise(await runChecks(origin.origin, (url, init) => fetch(url, init)))
  console.log(result.text)
  process.exit(result.ready ? 0 : 1)
}
main().catch((e) => {
  console.error(String(e))
  process.exit(2)
})
