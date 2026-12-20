// Cloudflare Workers entry point. The API is the same Hono app as the
// local Node entry; the built SPA is served as static assets (see
// wrangler.jsonc). State is per-isolate memory, so a deployed sample can
// be reset with POST /api/reset and may reset on its own when the
// isolate is recycled. That is acceptable for fictional sample data and
// is stated in the README.
//
// The deployed shelf is the public demo, so this entry wraps the app
// and marks requests demoMode: POST /api/import (the one route that
// replaces the whole shelf with a visitor's file) and POST /api/reset
// answer 403, and the parts payload carries the flag so the screen
// can say why those two are notes instead of buttons. Everything
// else stays usable.

import { Hono } from 'hono'
import app from './app.ts'

const demo = new Hono<{ Variables: { demoMode?: boolean } }>()
demo.use('*', async (c, next) => {
  c.set('demoMode', true)
  await next()
})
demo.route('/', app)

export default demo
