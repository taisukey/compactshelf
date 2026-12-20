// Cloudflare Workers entry point. The API is the same Hono app as the
// local Node entry; the built SPA is served as static assets (see
// wrangler.jsonc). State is per-isolate memory, so a deployed sample can
// be reset with POST /api/reset and may reset on its own when the
// isolate is recycled. That is acceptable for fictional sample data and
// is stated in the README.
//
// The deployed shelf is the public demo, so this entry wraps the app
// and marks requests importDisabled: POST /api/import (the one route
// that replaces the whole shelf with a visitor's file) answers 403,
// and the parts payload carries the flag so the screen can say why
// the import button is a note instead. Everything else stays usable.

import { Hono } from 'hono'
import app from './app.ts'

const demo = new Hono<{ Variables: { importDisabled?: boolean } }>()
demo.use('*', async (c, next) => {
  c.set('importDisabled', true)
  await next()
})
demo.route('/', app)

export default demo
