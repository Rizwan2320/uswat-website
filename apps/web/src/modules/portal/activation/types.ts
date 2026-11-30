/** Activation of a claimed account by the department head (FP-01, section 5.6). Shapes only. */
export type ActivationDecision = 'activated' | 'declined'
export const ACTIVATION_DECISIONS: readonly ActivationDecision[] = ['activated', 'declined']

/** `fallback`: the person's department has no active head, so the Registrar's office confirms (FP-24). */
export type PendingItem = { subjectId: string; name: string; email: string; claimedAt: number; recordRef: string | null; department: string; fallback: boolean }
export type ActivationInput = { subjectId: string; decision: ActivationDecision }
/** 'forbidden': not a head, other department, oneself, or unknown (never told apart). 'stale': no longer waiting, or no second factor yet. */
export type ActivationOutcome = 'ok' | 'forbidden' | 'stale'

export interface ActivationStore {
  isHead(userId: string): Promise<boolean>
  /** A head of a department, or the Registrar's office (which confirms only where a department has no active head). */
  canConfirm(userId: string): Promise<boolean>
  listPending(headId: string): Promise<PendingItem[]>
  decide(headId: string, input: ActivationInput, now: number): Promise<ActivationOutcome>
}
