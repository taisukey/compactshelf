// compactshelf API (Hono).
//
// Local trial: run with @hono/node-server (`npm run api` / `npm start`).
// The route definitions themselves are runtime-agnostic, so the same app
// can be exported as a Cloudflare Workers handler later; only the static
// file serving below is Node-specific and would be replaced by Workers
// static assets (see wrangler.jsonc, draft only — nothing is deployed).

import { Hono } from 'hono'
import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { parts, bom, STATUSES } from './data.js'

const app = new Hono()

const initialStatus = new Map(parts.map((p) => [p.code, p.status]))
const view = (p) => ({ ...p, statusLabel: STATUSES[p.status] })
const find = (code) => parts.find((p) => p.code === code)

// Search by code or name, partial match, case-insensitive.
app.get('/api/parts', (c) => {
  const q = (c.req.query('q') || '').trim().toLowerCase()
  const rows = q
    ? parts.filter(
        (p) =>
          p.code.toLowerCase().includes(q) ||
          p.name.toLowerCase().includes(q),
      )
    : parts
  return c.json({ statuses: STATUSES, parts: rows.map(view) })
})

app.get('/api/parts/:code', (c) => {
  const p = find(c.req.param('code'))
  if (!p) return c.json({ error: 'not found' }, 404)
  return c.json(view(p))
})

// One tap advances the status by one step. At the last status it stays.
app.post('/api/parts/:code/advance', (c) => {
  const p = find(c.req.param('code'))
  if (!p) return c.json({ error: 'not found' }, 404)
  if (p.status < STATUSES.length - 1) p.status += 1
  return c.json(view(p))
})

// Put the fictional sample back to its first state. Needed whichever
// storage is chosen: advancing is one-way, so a demo needs a way back.
app.post('/api/reset', (c) => {
  for (const p of parts) p.status = initialStatus.get(p.code)
  return c.json({ ok: true })
})

// BOM, one level: the parent plus its direct children.
app.get('/api/bom/:code', (c) => {
  const parent = find(c.req.param('code'))
  if (!parent) return c.json({ error: 'not found' }, 404)
  const children = (bom[parent.code] || []).map((row) => ({
    ...view(find(row.code)),
    qtyPerParent: row.qty,
  }))
  return c.json({ parent: view(parent), children })
})

// Serve the built SPA when dist/ exists (after `npm run build`).
app.use('/*', serveStatic({ root: './dist' }))

const port = Number(process.env.PORT || 8787)
serve({ fetch: app.fetch, port }, () => {
  console.log(`compactshelf api: http://localhost:${port}`)
})

export default app
