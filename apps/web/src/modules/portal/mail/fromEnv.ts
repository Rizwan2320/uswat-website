import { demoMailer } from './demoMailer'
import { createResendMailer } from './resendMailer'
import type { Mailer } from './types'

type Env = Record<string, string | undefined>

/** Resend's own test sender: it only delivers to the address the Resend account was opened with. */
export const TEST_SENDER = 'onboarding@resend.dev'
const SENDER = /^(?:[^<>\r\n@]{1,80} )?<?[A-Za-z0-9._%+-]{1,64}@[A-Za-z0-9.-]{1,190}\.[A-Za-z]{2,24}>?$/

function usableBase(raw: string): boolean {
  try {
    const u = new URL(raw)
    const local = u.hostname === 'localhost' || u.hostname === '127.0.0.1'
    return (u.protocol === 'https:' || (u.protocol === 'http:' && local)) && !u.username && !u.password && !u.search && !u.hash
  } catch {
    return false
  }
}

/**
 * The mailer in use: Resend when a key is set and the sender and address are usable, otherwise the demonstration mailer.
 * A half-configured setup is never used, so a typo shows the message on screen instead of failing silently.
 */
export function mailerFromEnv(env: Env, fetchImpl?: typeof fetch): Mailer {
  const apiKey = env.PORTAL_RESEND_API_KEY?.trim()
  if (!apiKey) return demoMailer
  const from = (env.PORTAL_MAIL_FROM?.trim() || TEST_SENDER)
  if (!SENDER.test(from)) return demoMailer
  const baseUrl = env.PORTAL_RESEND_BASE_URL?.trim() || undefined
  if (baseUrl && !usableBase(baseUrl)) return demoMailer
  return createResendMailer({ apiKey, from, baseUrl, fetchImpl })
}
