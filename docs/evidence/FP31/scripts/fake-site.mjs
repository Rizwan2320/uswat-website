/**
 * A local stand-in for the public site's POST /api/portal/publish (FP-27). It checks the HMAC itself (not with the portal's code), so a
 * wrong signature or an old timestamp is refused with 404 as the real receiver would. PORT, SECRET, LOG. POST /__mode {"status":503} changes the answer.
 */
import http from 'node:http'
import fs from 'node:fs'
import { createHash, createHmac, timingSafeEqual } from 'node:crypto'
const { PORT, SECRET, LOG } = process.env
let status = 200
const ok = (body, h) => {
  const t = h['x-uswat-timestamp'], s = h['x-uswat-signature']
  if (!t || !s || !/^\d{10,16}$/.test(t) || !/^[0-9a-f]{64}$/.test(s) || Math.abs(Date.now() - Number(t)) > 300000) return false
  const want = createHmac('sha256', SECRET).update(`${t}.${createHash('sha256').update(body).digest('hex')}`).digest()
  const got = Buffer.from(s, 'hex')
  return want.length === got.length && timingSafeEqual(want, got)
}
http.createServer((req, res) => {
  let body = ''
  req.on('data', (c) => (body += c))
  req.on('end', () => {
    if (req.url === '/__mode') { status = JSON.parse(body).status; res.end('ok'); return }
    if (req.method === 'POST' && req.url === '/api/portal/publish') {
      const verified = ok(body, req.headers)
      fs.appendFileSync(LOG, JSON.stringify({ verified, answered: verified ? status : 404, message: verified ? JSON.parse(body) : null }) + '\n')
      res.statusCode = verified ? status : 404
      res.end('{}')
      return
    }
    res.statusCode = 404; res.end('{}')
  })
}).listen(Number(PORT), '127.0.0.1')
