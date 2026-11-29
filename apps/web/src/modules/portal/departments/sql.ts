/**
 * Shared SQL pieces. "Active" follows the rest of the portal: an account with no status row (the sample accounts) is active.
 * A department "has a head" only while that head's account is active; a head who has left or is suspended does not count.
 */
export const HAS_ACTIVE_HEAD = (deptExpr: string) =>
  `exists (select 1 from "head_role" hh
             join "account_department" hhd on hhd."userId" = hh."userId"
             left join "account_status" hhs on hhs."userId" = hh."userId"
            where lower(hhd."department") = lower(${deptExpr}) and coalesce(hhs."status", 'active') = 'active')`

export const STATE_OF = (statusExpr: string) =>
  `case coalesce(${statusExpr}, 'active') when 'pending-activation' then 'waiting' when 'left' then 'left' when 'suspended' then 'suspended' else 'active' end`
