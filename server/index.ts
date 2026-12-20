// Local entry point: Hono API plus the built SPA, on Node.
// On Cloudflare the same app runs from server/worker.js and the SPA is
// served as static assets; nothing here is deployed by default.

import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import app from './app.ts'
import demo from './worker.ts'

// Set COMPACTSHELF_DEMO=1 to mirror the public demo (import off).
const root = process.env.COMPACTSHELF_DEMO === '1' ? demo : app

root.use('/*', serveStatic({ root: './dist' }))

const port = Number(process.env.PORT || 8787)
serve({ fetch: root.fetch, port }, () => {
  console.log(`compactshelf api: http://localhost:${port}`)
})
