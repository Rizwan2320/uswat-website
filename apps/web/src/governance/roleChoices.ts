/**
 * Which roles the Role box offers (slice 3bc). Pure, so it is a table in a unit test.
 *
 * - A platform admin is offered every role except Site Manager. Site Manager is not given to new accounts
 *   (the owner's decision, 2026-12-02); an account that already has it keeps it and still shows it.
 * - A head of department or office may only set Programme coordinator or Contributor, for their own team; the
 *   server holds the same limit (teamAccess.ts), this only stops the box offering what would be refused.
 * - Anyone else sees only the role the account already has.
 *
 * Nothing here grants anything.
 */

export type RoleOption = { value: string; label: unknown }

const HEAD_MAY_SET = ['editor', 'contributor']
const NOT_FOR_NEW_ACCOUNTS = ['siteManager']

export function roleChoices<T extends RoleOption>(
  options: readonly T[],
  me: { role?: unknown } | null | undefined,
  current: unknown,
): T[] {
  const keep = typeof current === 'string' ? current : null
  const myRole = typeof me?.role === 'string' ? me.role : null
  return options.filter((o) => {
    if (o.value === keep) return true
    if (myRole === 'platformAdmin') return !NOT_FOR_NEW_ACCOUNTS.includes(o.value)
    if (myRole === 'approver') return HEAD_MAY_SET.includes(o.value)
    return false
  })
}
