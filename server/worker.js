// Cloudflare Workers entry point. The API is the same Hono app as the
// local Node entry; the built SPA is served as static assets (see
// wrangler.jsonc). State is per-isolate memory, so a deployed sample can
// be reset with POST /api/reset and may reset on its own when the
// isolate is recycled. That is acceptable for fictional sample data and
// is stated in the README.

import app from './app.js'

export default app
