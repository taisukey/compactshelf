// Local entry point: Hono API plus the built SPA, on Node.
// On Cloudflare the same routes run inside a Durable Object (see
// server/worker.ts) and the SPA is served as static assets.

import { Hono } from 'hono'
import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import app from './app.ts'

// Set COMPACTSHELF_DEMO=1 to mirror the public demo (import and
// reset off): the same app, wrapped with the demoMode mark.
const demo = new Hono<{ Variables: { demoMode?: boolean } }>()
demo.use('*', async (c, next) => {
  c.set('demoMode', true)
  await next()
})
demo.route('/', app)

const root = process.env.COMPACTSHELF_DEMO === '1' ? demo : app

root.use('/*', serveStatic({ root: './dist' }))

const port = Number(process.env.PORT || 8787)
serve({ fetch: root.fetch, port }, () => {
  console.log(`compactshelf api: http://localhost:${port}`)
})
