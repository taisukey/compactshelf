// Local entry point: Hono API plus the built SPA, on Node.
// On Cloudflare the same routes run inside a Durable Object (see
// server/worker.ts) and the SPA is served as static assets.

import { Hono } from 'hono'
import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import app from './local-app.ts'
import { buildApp } from './app.ts'
import { parts } from './data.ts'

// Set COMPACTSHELF_DEMO=1 to mirror the public demo (import and
// reset off, expectations required): the same routes, built with
// the demo argument over its own copy of the sample.
const demo = buildApp(parts.map((p) => ({ ...p })), { demo: true })

const root = new Hono()
// This entry is a local tool, and browsers can be made to talk to
// it from any web page. Two guards: the Host must be this machine,
// and a POST that carries a body must carry it as JSON (a cross-site
// form post cannot, and needs no preflight — so it stops here).
const LOCAL_HOSTS = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i
root.use('*', async (c, next) => {
  const host = c.req.header('host') || ''
  if (!LOCAL_HOSTS.test(host)) return c.json({ error: 'local only' }, 403)
  if (c.req.method === 'POST') {
    // A body can arrive length-framed or chunked; both count.
    const len = Number(c.req.header('content-length') || 0)
    const chunked = (c.req.header('transfer-encoding') || '').includes('chunked')
    const type = c.req.header('content-type') || ''
    if ((len > 0 || chunked) && !type.includes('application/json')) {
      return c.json({ error: 'json required' }, 415)
    }
  }
  await next()
})


root.route('/', process.env.COMPACTSHELF_DEMO === '1' ? demo : app)

root.use('/*', serveStatic({ root: './dist' }))

const port = Number(process.env.PORT || 8787)
serve({ fetch: root.fetch, port }, () => {
  console.log(`compactshelf api: http://localhost:${port}`)
})
