// The local Node entry's two guards, exercised over real HTTP:
// the Host must be this machine (any case — DNS names are
// case-insensitive), and a POST carrying a body must carry JSON,
// however the body is framed (Content-Length or chunked).
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import http from 'node:http'

const PORT = 8919
let server

function raw({ method = 'GET', path = '/api/parts', headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port: PORT, path, method, headers }, (res) => {
      res.resume()
      res.on('end', () => resolve(res.statusCode))
    })
    req.on('error', reject)
    if (body) req.write(body) // no Content-Length -> chunked framing
    req.end()
  })
}

before(async () => {
  server = spawn('node', ['server/index.ts'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' })
  for (let i = 0; i < 40; i++) {
    try { const r = await fetch(`http://localhost:${PORT}/api/parts`); if (r.ok) break } catch {}
    await new Promise((r) => setTimeout(r, 250))
  }
})
after(() => server?.kill())

test('a foreign Host is refused, an uppercase local Host is not', async () => {
  assert.equal(await raw({ headers: { host: 'evil.example' } }), 403)
  assert.equal(await raw({ headers: { host: `LOCALHOST:${PORT}` } }), 200)
})

test('a chunked form POST is refused like a length-framed one', async () => {
  const status = await raw({ method: 'POST', path: '/api/reset', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'x=1' })
  assert.equal(status, 415)
})
