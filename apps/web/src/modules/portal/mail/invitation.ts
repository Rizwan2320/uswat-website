import type { MailMessage } from './types'

const when = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeStyle: 'short', timeZone: 'UTC' })

/** The invitation message, in plain words. The link is the only secret in it; the caller decides where it may go. */
export function invitationMessage(input: { name: string; email: string; department: string; link: string; expiresAt: number; /** Who made the invitation. Defaults to the Registrar's office. */ by?: 'registrar' | 'head' }): MailMessage {
  const who = input.by === 'head' ? 'Your head of department' : "The Registrar's office"
  return {
    to: input.email,
    subject: 'Your invitation to the University of Swat faculty portal',
    text: [
      `Dear ${input.name},`,
      '',
      `${who} has invited you to the faculty portal as a member of ${input.department}. Open this link to create your account:`,
      '',
      input.link,
      '',
      `The link works once and expires on ${when.format(new Date(input.expiresAt))} UTC. You will choose a password and set up a passkey, and your head of department then confirms your account.`,
      '',
      'If you were not expecting this message, ignore it. Nothing happens unless you open the link.',
      '',
      'This is a sample portal for demonstration. It is not the university’s system.',
    ].join('\n'),
  }
}
