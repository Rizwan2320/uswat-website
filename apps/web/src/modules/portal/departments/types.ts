/** Departments, who heads them, and who is in them (FP-24). Shapes only. */
export type PersonState = 'active' | 'waiting' | 'suspended' | 'left'
export type DepartmentRef = { key: string; name: string; sample: boolean }
export type DepartmentRow = DepartmentRef & {
  heads: { id: string; name: string; email: string }[]
  reviewers: number
  active: number
  waiting: number
}
export type Member = { id: string; name: string; email: string; state: PersonState; head: boolean; reviewer: boolean }
export type RoleKind = 'head' | 'reviewer'
export type RoleInput = { subjectId: string; role: RoleKind; grant: boolean }
/** 'forbidden': not the Registrar, yourself, or unknown. 'not-active': only an active account can hold a role. 'unchanged': nothing to do. */
export type RoleOutcome = 'ok' | 'forbidden' | 'not-active' | 'no-department' | 'unchanged'

export interface DepartmentStore {
  isVerifier(userId: string): Promise<boolean>
  isHead(userId: string): Promise<boolean>
  /** Every department with its people counts, and how many accounts have a department that is not on the list. */
  overview(): Promise<{ departments: DepartmentRow[]; unlisted: number }>
  /** One department and its people, or null for an unknown key. */
  members(key: string): Promise<{ department: DepartmentRef; people: Member[] } | null>
  /** The department of this head's own account and its people, or null. */
  membersOfHead(headId: string): Promise<{ department: DepartmentRef | null; name: string; people: Member[] } | null>
  /** The listed department for a name typed in any letter case, with whether it has an active head. Null when not on the list. */
  resolve(name: string): Promise<{ name: string; key: string; hasHead: boolean } | null>
  /** Every listed department with whether it has an active head, for the invite screen. */
  options(): Promise<{ name: string; sample: boolean; hasHead: boolean }[]>
  setRole(actorId: string, input: RoleInput, now: number): Promise<RoleOutcome>
}
