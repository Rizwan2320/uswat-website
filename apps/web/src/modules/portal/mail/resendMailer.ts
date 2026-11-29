import type { Mailer, MailMessage, MailResult } from './types'

export type ResendOptions = {
  apiKey: string
  /** `name@domain` or `Name <name@domain>`. */
  from: string
  /** Defaults to Resend's API. Only tests point it elsewhere. */
  baseUrl?: string
  fetchImpl?: typeof fetch
  timeoutMs?: number
}

/**
 * Sends through Resend's HTTPS API (POST /emails). No library. Any refusal, network error or timeout is `failed`: the invite screen then
 * shows the message to copy, so a refused send never loses an invitation. The key and the message are never put in a result or an error.
 */
export function createResendMailer(options: ResendOptions): Mailer {
  const base = (options.baseUrl ?? 'https://api.resend.com').replace(/\/+$/, '')
  const doFetch = options.fetchImpl ?? fetch
  const timeoutMs = options.timeoutMs ?? 10_000
  return {
    async send(message: MailMessage): Promise<MailResult> {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), timeoutMs)
      try {
        const res = await doFetch(`${base}/emails`, {
          method: 'POST',
          headers: { authorization: `Bearer ${options.apiKey}`, 'content-type': 'application/json' },
          body: JSON.stringify({ from: options.from, to: [message.to], subject: message.subject, text: message.text }),
          signal: controller.signal,
        })
        return res.ok ? { ok: true } : { ok: false, reason: 'failed' }
      } catch {
        return { ok: false, reason: 'failed' }
      } finally {
        clearTimeout(timer)
      }
    },
  }
}
