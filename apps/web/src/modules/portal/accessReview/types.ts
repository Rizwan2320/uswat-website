/** The chair's quarterly access review (FP-30, ADR-0034). Shapes only. */
export type PersonState = 'active' | 'waiting' | 'suspended'
export type Decision = 'keep' | 'flag'
export const NOTE_MAX = 200

/** What the head sees about a person, and what is saved as the snapshot. */
export type ReviewPerson = {
  id: string
  name: string
  state: PersonState
  head: boolean
  reviewer: boolean
  delegationsGiven: number
  delegationsReceived: number
  passkeys: number
  /** Epoch milliseconds of the last successful sign-in, or null if there is none. */
  lastSignIn: number | null
}
export type Answer = { subjectId: string; decision: Decision; note: string | null }
export type DoneSummary = { at: number; headName: string; people: number; flagged: number }
export type FlaggedPerson = { name: string; state: PersonState; note: string }

/** 'changed': the people in the department are not the ones the head was shown (someone joined or left): reload. */
export type SubmitOutcome = 'ok' | 'already' | 'changed' | 'forbidden'

export interface AccessReviewStore {
  /** The head's own department (taken from their account), its people except the head and anyone who has left, and this quarter's review if done. Null when the account is not an active head of a listed department. */
  forHead(headId: string, quarter: string, now: number): Promise<{ department: string; sample: boolean; people: ReviewPerson[]; done: DoneSummary | null } | null>
  submit(headId: string, quarter: string, answers: Answer[], now: number): Promise<SubmitOutcome>
  /** Per department (lower-case name) the review done in this quarter. */
  doneByDepartment(quarter: string): Promise<Map<string, DoneSummary>>
  /** The people the head flagged in this quarter for one listed department, with the reason. */
  flagged(departmentName: string, quarter: string): Promise<FlaggedPerson[]>
  isVerifier(userId: string): Promise<boolean>
  /** True when this account is an active head of a listed department whose review for this quarter is not done. */
  isDue(userId: string, quarter: string): Promise<boolean>
}
