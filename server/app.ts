// compactshelf API (Hono).
//
// buildApp(shelf) registers every route against one in-memory shelf
// array. server/index.ts runs it on Node with the sample data;
// server/worker.ts runs it inside a Durable Object, so the deployed
// demo has exactly one shelf that the screen and the MCP endpoint
// share. State is in memory on purpose — this is a work sample with
// fictional data, and POST /api/reset puts it back to the first state.

import { Hono } from 'hono'
import { parts, bom, STATUSES, type Part } from './data.ts'
import { handleMcpMessage } from './mcp-core.ts'

export function buildApp(shelf: Part[]) {

// The public demo entry (server/worker.ts) marks its requests with
// the demoMode variable: import is the one route that replaces
// the whole shelf with a visitor's file, so the demo turns just that
// routes off: import, and reset (one tap would restore the sample
// for every visitor of that isolate). Every other write stays
// available. Local runs never set the variable.
const app = new Hono<{ Variables: { demoMode?: boolean } }>()

const initialParts = shelf.map((p) => ({ ...p }))
const view = (p: Part) => ({ ...p, statusLabel: STATUSES[p.status] })
const find = (code: string) => shelf.find((p) => p.code === code)

// Search by code or name, partial match, case-insensitive.
app.get('/api/parts', (c) => {
  const q = (c.req.query('q') || '').trim().toLowerCase()
  const rows = q
    ? shelf.filter(
        (p) =>
          p.code.toLowerCase().includes(q) ||
          p.name.toLowerCase().includes(q) ||
          p.nameEn.toLowerCase().includes(q) ||
          (p.nameIt || '').toLowerCase().includes(q) ||
          p.location.toLowerCase().includes(q) ||
          `${p.location}-${p.level}-${p.bin}`.toLowerCase().includes(q),
      )
    : shelf
  return c.json({ statuses: STATUSES, parts: rows.map(view), demoMode: !!c.get('demoMode') })
})

app.get('/api/parts/:code', (c) => {
  const p = find(c.req.param('code'))
  if (!p) return c.json({ error: 'not found' }, 404)
  return c.json(view(p))
})

// One tap advances the status by one step. At the last status it stays.
// A caller that saw a status can send it as expectedStatus: if the part
// has moved since (a double tap, a second client), the request answers
// 409 with the current row instead of advancing a second step.
app.post('/api/parts/:code/advance', async (c) => {
  const p = find(c.req.param('code'))
  if (!p) return c.json({ error: 'not found' }, 404)
  const body = (await c.req.json().catch(() => ({}))) as { expectedStatus?: unknown }
  if (body.expectedStatus !== undefined && Number(body.expectedStatus) !== p.status) {
    return c.json({ error: 'status changed', ...view(p) }, 409)
  }
  if (p.status < STATUSES.length - 1) p.status += 1
  return c.json(view(p))
})

// One step back, for correcting a mis-tap. Drawer-only in the UI:
// the flow itself stays one-way. The same expectedStatus guard as
// advance applies: a double tap must not step back twice either.
app.post('/api/parts/:code/retreat', async (c) => {
  const p = find(c.req.param('code'))
  if (!p) return c.json({ error: 'not found' }, 404)
  const body = (await c.req.json().catch(() => ({}))) as { expectedStatus?: unknown }
  if (body.expectedStatus !== undefined && Number(body.expectedStatus) !== p.status) {
    return c.json({ error: 'status changed', ...view(p) }, 409)
  }
  if (p.status > 0) p.status -= 1
  return c.json(view(p))
})

app.post('/api/parts/:code/qty', async (c) => {
  const p = find(c.req.param('code'))
  if (!p) return c.json({ error: 'not found' }, 404)
  // The request body is untyped JSON; only the fields read are named.
  const body = (await c.req.json().catch(() => ({}))) as { delta?: unknown; expectedQty?: unknown }
  // Same guard as advance: a stale view of the stock answers 409
  // instead of applying the delta twice.
  if (body.expectedQty !== undefined && Number(body.expectedQty) !== p.qty) {
    return c.json({ error: 'qty changed', ...view(p) }, 409)
  }
  const next = p.qty + (Number(body.delta) || 0)
  if (next > 9999) return c.json({ error: 'bad qty', ...view(p) }, 400)
  p.qty = Math.max(0, next)
  return c.json(view(p))
})

// Phase A: structured placement. level = shelf board, bin = slot on the
// board, height = how high the board sits (low / mid / high).
app.post('/api/parts/:code/location', async (c) => {
  const p = find(c.req.param('code'))
  if (!p) return c.json({ error: 'not found' }, 404)
  const body = (await c.req.json().catch(() => ({}))) as { level?: unknown; bin?: unknown; height?: unknown }
  const level = Number(body.level), bin = Number(body.bin)
  if (!Number.isInteger(level) || level < 1 || level > 9) return c.json({ error: 'bad level' }, 400)
  if (!Number.isInteger(bin) || bin < 1 || bin > 9) return c.json({ error: 'bad bin' }, 400)
  if (body.height !== 'low' && body.height !== 'mid' && body.height !== 'high') return c.json({ error: 'bad height' }, 400)
  p.level = level; p.bin = bin; p.height = body.height
  return c.json(view(p))
})

// Put the fictional sample back to its first state. Needed whichever
// storage is chosen: advancing is one-way, so a demo needs a way back.
app.post('/api/reset', (c) => {
  if (c.get('demoMode')) return c.json({ error: 'reset is disabled on the public demo' }, 403)
  // Back to the first state means the whole shelf: status, stock,
  // placement, and the sample rows themselves after an import.
  shelf.splice(0, shelf.length, ...initialParts.map((p) => ({ ...p })))
  return c.json({ ok: true })
})

// BOM, one level: the parent plus its direct children.
app.get('/api/bom/:code', (c) => {
  const parent = find(c.req.param('code'))
  if (!parent) return c.json({ error: 'not found' }, 404)
  const children = (bom[parent.code] || [])
    .flatMap((row) => {
      const child = find(row.code)
      return child ? [{ ...view(child), qtyPerParent: row.qty }] : []
    })
  return c.json({ parent: view(parent), children })
})


// All BOM relations, flat. The keifu-family adapter reads this shape.
app.get('/api/relations', (c) => {
  // Edges only count while both ends are on the current shelf. After an
  // import replaces the shelf, stale edges must not outlive their parts.
  const codes = new Set(shelf.map((p) => p.code))
  const edges = Object.entries(bom).flatMap(([parent, rows]) =>
    rows.filter((row) => codes.has(parent) && codes.has(row.code))
      .map((row) => ({ parent, child: row.code, qty: row.qty })))
  return c.json({ edges })
})

// Import replaces the shelf with the posted rows (sample scale only:
// at most 200 rows, codes required, unknown fields dropped).
// A posted row is untyped JSON; every field is validated below before
// it is read, so the fields are named here as unknown.
interface ImportRow {
  code?: unknown
  name?: unknown
  nameEn?: unknown
  nameIt?: unknown
  status?: unknown
  qty?: unknown
  location?: unknown
  level?: unknown
  bin?: unknown
  height?: unknown
  note?: unknown
  noteEn?: unknown
  noteIt?: unknown
}

app.post('/api/import', async (c) => {
  if (c.get('demoMode')) return c.json({ error: 'import is disabled on the public demo' }, 403)
  const body = (await c.req.json().catch(() => null)) as { parts?: ImportRow[] } | null
  const rows = Array.isArray(body?.parts) ? body.parts : null
  if (!rows || rows.length === 0 || rows.length > 200) return c.json({ error: 'bad rows' }, 400)
  const seen = new Set<string>()
  const clean: Part[] = []
  for (const r of rows) {
    const code = String(r.code || '').trim()
    if (!code) return c.json({ error: 'code required' }, 400)
    if (seen.has(code)) return c.json({ error: 'duplicate code', code }, 400)
    seen.add(code)
    // No silent reshaping: a present-but-invalid status or qty rejects
    // the whole import, naming the row. Absent fields keep defaults.
    if (r.status !== undefined && !(Number.isInteger(Number(r.status)) && Number(r.status) >= 0 && Number(r.status) <= 3))
      return c.json({ error: 'bad status', code }, 400)
    if (r.qty !== undefined && !(Number.isFinite(Number(r.qty)) && Number(r.qty) >= 0))
      return c.json({ error: 'bad qty', code }, 400)
    // Names are text: an object here would otherwise be stored as the
    // literal string "[object Object]".
    for (const key of ['name', 'nameEn', 'nameIt'] as const) {
      if (r[key] !== undefined && typeof r[key] !== 'string')
        return c.json({ error: 'bad name', code }, 400)
    }
    // Placement follows the same rule as the location endpoint: an
    // integer in 1..9, never a silent clamp or a fractional bin.
    if (r.level !== undefined && !(Number.isInteger(Number(r.level)) && Number(r.level) >= 1 && Number(r.level) <= 9))
      return c.json({ error: 'bad level', code }, 400)
    if (r.bin !== undefined && !(Number.isInteger(Number(r.bin)) && Number(r.bin) >= 1 && Number(r.bin) <= 9))
      return c.json({ error: 'bad bin', code }, 400)
    clean.push({
      code,
      name: String(r.name || code),
      nameEn: String(r.nameEn || r.name || code),
      nameIt: String(r.nameIt || r.nameEn || r.name || code),
      status: Number(r.status) || 0,
      location: String(r.location || '-'),
      level: Math.min(9, Math.max(1, Number(r.level) || 1)),
      bin: Math.min(9, Math.max(1, Number(r.bin) || 1)),
      height: r.height === 'low' || r.height === 'mid' || r.height === 'high' ? r.height : 'mid',
      qty: Number(r.qty) || 0,
      note: String(r.note || ''),
      noteEn: String(r.noteEn || r.note || ''),
      noteIt: String(r.noteIt || r.note || ''),
    })
  }
  shelf.splice(0, shelf.length, ...clean)
  return c.json({ ok: true, count: clean.length })
})

// The same read-only MCP tools as the stdio server, over HTTP
// (Streamable HTTP, stateless). The tools read this app's shelf, so
// on the deployed demo an AI client and the screen share one state.
app.post('/mcp', async (c) => {
  // Streamable HTTP housekeeping: a browser always sends Origin, and
  // a foreign one has no business here (DNS-rebinding hygiene). MCP
  // clients are not browsers and usually send none.
  const origin = c.req.header('origin')
  if (origin) {
    try {
      if (new URL(origin).host !== new URL(c.req.url).host) return c.json({ error: 'bad origin' }, 403)
    } catch { return c.json({ error: 'bad origin' }, 403) }
  }
  const msg = await c.req.json().catch(() => null)
  if (!msg || typeof msg !== 'object') return c.json({ error: 'bad request' }, 400)
  const res = handleMcpMessage(shelf, msg)
  if (!res) return c.body(null, 202)
  return c.json(res)
})

return app
}

export default buildApp(parts)
