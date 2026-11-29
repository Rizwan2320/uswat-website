import type { Mailer } from './types'

/** The demonstration mailer: sends nothing and says so. The caller then shows the message to the person who must pass it on. */
export const demoMailer: Mailer = {
  async send() {
    return { ok: false, reason: 'not-configured' }
  },
}
