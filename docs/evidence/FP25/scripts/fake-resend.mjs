/** A local stand-in for Resend's POST /emails. PORT, LOG (file for received bodies). POST /__mode with {"status":403} changes the answer. */
import http from 'node:http'
import fs from 'node:fs'
const { PORT, LOG } = process.env
let status = 200
http.createServer((req, res) => {
  let body = ''
  req.on('data', (c) => (body += c))
  req.on('end', () => {
    if (req.url === '/__mode') { status = JSON.parse(body).status; res.end('ok'); return }
    if (req.method === 'POST' && req.url === '/emails') {
      fs.appendFileSync(LOG, JSON.stringify({ auth: req.headers.authorization, status, body: JSON.parse(body) }) + '\n')
      res.statusCode = status
      res.setHeader('content-type', 'application/json')
      res.end(status === 200 ? '{"id":"fake-1"}' : '{"message":"refused"}')
      return
    }
    res.statusCode = 404; res.end('{}')
  })
}).listen(Number(PORT), '127.0.0.1')
