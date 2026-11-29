/**
 * The one place the portal hands a message to an email system. Nothing else in the portal sends mail.
 * A mailer that cannot send says so; it never pretends. Real sending needs a provider and a sender address (the owner's decision),
 * and is added by writing one more `Mailer`, not by changing a screen.
 */
export type MailMessage = { to: string; subject: string; text: string }
export type MailResult = { ok: true } | { ok: false; reason: 'not-configured' | 'failed' }
export interface Mailer {
  send(message: MailMessage): Promise<MailResult>
}
