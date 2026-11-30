import { describe, expect, it } from 'vitest'

import { demoMailer } from '@/modules/portal/mail/demoMailer'
import { mailerFromEnv, TEST_SENDER } from '@/modules/portal/mail/fromEnv'
import { createResendMailer } from '@/modules/portal/mail/resendMailer'

const KEY = 're_test_key_do_not_leak_123'
const message = { to: 'nadia.sample@example.invalid', subject: 'Hello', text: 'Open https://portal.test/portal/claim/SECRETTOKEN' }

type Call = { url: string; init: RequestInit }
function fake(answer: () => Promise<Response> | Response) {
  const calls: Call[] = []
  const fetchImpl = (async (url: string, init: RequestInit) => {
    calls.push({ url, init })
    return answer()
  }) as unknown as typeof fetch
  return { calls, fetchImpl }
}

describe('the Resend mailer', () => {
  it('sends one POST with the bearer key and the message as JSON, and returns ok on success', async () => {
    const f = fake(() => new Response('{"id":"x"}', { status: 200 }))
    const r = await createResendMailer({ apiKey: KEY, from: 'Registrar <registrar@example.invalid>', fetchImpl: f.fetchImpl }).send(message)
    expect(r).toEqual({ ok: true })
    expect(f.calls).toHaveLength(1)
    expect(f.calls[0]!.url).toBe('https://api.resend.com/emails')
    expect(f.calls[0]!.init.method).toBe('POST')
    expect((f.calls[0]!.init.headers as Record<string, string>).authorization).toBe(`Bearer ${KEY}`)
    expect(JSON.parse(String(f.calls[0]!.init.body))).toEqual({ from: 'Registrar <registrar@example.invalid>', to: [message.to], subject: 'Hello', text: message.text })
  })
  it('a base address with a trailing slash still posts to /emails', async () => {
    const f = fake(() => new Response('{}', { status: 200 }))
    await createResendMailer({ apiKey: KEY, from: 'a@example.invalid', baseUrl: 'http://127.0.0.1:9/', fetchImpl: f.fetchImpl }).send(message)
    expect(f.calls[0]!.url).toBe('http://127.0.0.1:9/emails')
  })
  it.each([403, 422, 429, 500])('a %i answer is a failed send, and nothing sensitive is in the result', async (status) => {
    const f = fake(() => new Response(`{"message":"${KEY} ${message.text}"}`, { status }))
    const r = await createResendMailer({ apiKey: KEY, from: 'a@example.invalid', fetchImpl: f.fetchImpl }).send(message)
    expect(r).toEqual({ ok: false, reason: 'failed' })
    expect(JSON.stringify(r)).not.toContain(KEY)
  })
  it('a network error is a failed send, not a throw', async () => {
    const f = fake(() => { throw new Error(`connect failed for ${KEY}`) })
    const r = await createResendMailer({ apiKey: KEY, from: 'a@example.invalid', fetchImpl: f.fetchImpl }).send(message)
    expect(r).toEqual({ ok: false, reason: 'failed' })
  })
  it('a slow answer is cut off and is a failed send', async () => {
    const fetchImpl = ((_url: string, init: RequestInit) =>
      new Promise((_resolve, reject) => init.signal?.addEventListener('abort', () => reject(new Error('aborted'))))) as unknown as typeof fetch
    const r = await createResendMailer({ apiKey: KEY, from: 'a@example.invalid', fetchImpl, timeoutMs: 30 }).send(message)
    expect(r).toEqual({ ok: false, reason: 'failed' })
  })
})

describe('choosing the mailer from the environment', () => {
  const f = () => fake(() => new Response('{}', { status: 200 }))
  it('no key, or a blank key, is the demonstration mailer', () => {
    expect(mailerFromEnv({})).toBe(demoMailer)
    expect(mailerFromEnv({ PORTAL_RESEND_API_KEY: '   ' })).toBe(demoMailer)
    expect(mailerFromEnv({ PORTAL_MAIL_FROM: 'registrar@example.invalid' })).toBe(demoMailer)
  })
  it('a key alone uses Resend with its test sender', async () => {
    const x = f()
    const m = mailerFromEnv({ PORTAL_RESEND_API_KEY: KEY }, x.fetchImpl)
    expect(m).not.toBe(demoMailer)
    await m.send(message)
    expect(JSON.parse(String(x.calls[0]!.init.body)).from).toBe(TEST_SENDER)
  })
  it('a key and a sender use that sender, with or without a display name', async () => {
    for (const from of ['registrar@uswat.example.invalid', 'Registrar’s Office <registrar@uswat.example.invalid>']) {
      const x = f()
      await mailerFromEnv({ PORTAL_RESEND_API_KEY: KEY, PORTAL_MAIL_FROM: from }, x.fetchImpl).send(message)
      expect(JSON.parse(String(x.calls[0]!.init.body)).from).toBe(from)
    }
  })
  it('an unusable sender or base address is never half used: the demonstration mailer answers', () => {
    for (const from of ['not-an-address', 'a@b', 'x@y.z\r\nBcc: me@evil.invalid', '<>']) {
      expect(mailerFromEnv({ PORTAL_RESEND_API_KEY: KEY, PORTAL_MAIL_FROM: from }), from).toBe(demoMailer)
    }
    for (const base of ['ftp://x.test', 'http://evil.example.com', 'https://user:pw@api.test', 'https://api.test/?a=1', 'nonsense']) {
      expect(mailerFromEnv({ PORTAL_RESEND_API_KEY: KEY, PORTAL_RESEND_BASE_URL: base }), base).toBe(demoMailer)
    }
    expect(mailerFromEnv({ PORTAL_RESEND_API_KEY: KEY, PORTAL_RESEND_BASE_URL: 'http://127.0.0.1:4010' })).not.toBe(demoMailer)
    expect(mailerFromEnv({ PORTAL_RESEND_API_KEY: KEY, PORTAL_RESEND_BASE_URL: 'https://api.resend.com' })).not.toBe(demoMailer)
  })
})
