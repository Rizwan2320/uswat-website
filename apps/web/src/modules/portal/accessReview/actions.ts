'use server'
import type { SubmitResult } from './service'
import { headReviewService } from './wiring'

/** The head is taken from the session. The request carries only the answers, one per person shown. */
export async function submitAccessReview(input: unknown): Promise<SubmitResult> {
  return headReviewService('/portal/department/review').submit(input)
}
