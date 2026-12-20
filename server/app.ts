// compactshelf API (Hono).
//
// buildApp(shelf, opts) registers every route against one in-memory
// shelf (its parts plus their BOM relations). server/index.ts runs it on Node with the sample data;
// server/worker.ts runs it inside a Durable Object, so the deployed
// demo has exactly one shelf that the screen and the MCP endpoint
// share. State is in memory on purpose — this is a work sample with
// fictional data, and POST /api/reset puts it back to the first state.
//
// The demo mark arrives as an argument, not as request state, so an
// entry that forgets it cannot exist: the local entry is the only
// one built without it. In demo mode, import and reset answer 403
// (import replaces the whole shelf with a visitor's file; reset
// would restore the sample for every visitor of the shared shelf),
// and the expected* guards become required instead of optional.
// Every other write stays available.

import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { STATUSES, type Part, type Shelf, type BomChild } from './data.ts'
import { handleMcpMessage, searchParts, view } from './mcp-core.ts'

const MAX_QTY = 9999

export function buildApp(shelf: Shelf, opts: { demo?: boolean } = {}) {
  const demo = !!opts.demo
  const app = new Hono()

  const shelfParts = shelf.parts
  const copyBom = (b: Record<string, BomChild[]>) =>
    Object.fromEntries(Object.entries(b).map(([k, rs]) => [k, rs.map((r) => ({ ...r }))]))
  const initialParts = shelfParts.map((p) => ({ ...p }))
  const initialBom = copyBom(shelf.bom)
  const find = (code: string) => shelfParts.find((p) => p.code === code)

  // An expectation, when present, must be a plain integer; null and
  // friends are a bad request, not a quiet mismatch. In demo mode
  // the expectation is required — the screen always sends it.
  function expectation(body: { expectedStatus?: unknown; expectedQty?: unknown }, key: 'expectedStatus' | 'expectedQty') {
    const v = body[key]
    if (v === undefined) return demo ? { error: `${key} required` } : { value: undefined }
    if (typeof v !== 'number' || !Number.isInteger(v)) return { error: `bad ${key}` }
    return { value: v }
  }

  // An integer field arrives either as a JSON number or as digits in
  // text form — the shelf's own CSV/XLSX import flow posts every cell
  // as a string. Both are the same value; anything else (a fraction,
  // a word, an empty cell, a boolean, an array) is invalid, never
  // coerced. Returns the integer, undefined when absent, null when
  // invalid. One rule, shared by import and the location endpoint.
  const intField = (v: unknown): number | null | undefined => {
    if (v === undefined) return undefined
    if (typeof v === 'number') return Number.isInteger(v) ? v : null
    if (typeof v === 'string' && /^-?\d+$/.test(v.trim())) return Number(v.trim())
    return null
  }
  const intIn = (v: unknown, lo: number, hi: number) => {
    const n = intField(v)
    return n !== undefined && n !== null && n >= lo && n <= hi
  }

  // A mutation body, when one is sent at all, must be a JSON object.
  // c.req.json() resolves to null for a literal null body (it does
  // not reject) and passes primitives straight through, so the old
  // .catch(() => ({})) read fields off null (a 500) or off a number
  // (a silent success). No body at all stays an empty object: a
  // plain body-less curl POST is a supported call.
  async function jsonBody(c: { req: { text(): Promise<string> } }): Promise<Record<string, unknown> | null> {
    const text = await c.req.text()
    if (!text) return {}
    try {
      const v: unknown = JSON.parse(text)
      return v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null
    } catch { return null }
  }

  app.get('/api/parts', (c) => {
    const rows = searchParts(shelf, c.req.query('q') || '')
    return c.json({ statuses: STATUSES, parts: rows.map(view), demoMode: demo })
  })

  // The error contract, one envelope for every route: { error } is
  // always present; a route about one row adds code (the part it
  // names); a conflict about that row's current state (409, and the
  // qty ceiling) adds part, the row as it stands, so the caller can
  // resync from the response itself.
  app.get('/api/parts/:code', (c) => {
    const p = find(c.req.param('code'))
    if (!p) return c.json({ error: 'not found', code: c.req.param('code') }, 404)
    return c.json(view(p))
  })

  // One tap advances the status by one step. At the last status it
  // stays. A caller that saw a status can send it as expectedStatus:
  // if the part has moved since (a double tap, a second client), the
  // request answers 409 with the current row instead of advancing a
  // second step. The check and the change are synchronous, so on the
  // single-threaded shelf the guard is atomic.
  app.post('/api/parts/:code/advance', async (c) => {
    const body = await jsonBody(c)
    if (!body) return c.json({ error: 'bad body' }, 400)
    const exp = expectation(body, 'expectedStatus')
    if (exp.error) return c.json({ error: exp.error }, 400)
    const p = find(c.req.param('code'))
    if (!p) return c.json({ error: 'not found', code: c.req.param('code') }, 404)
    if (exp.value !== undefined && exp.value !== p.status) {
      return c.json({ error: 'status changed', code: p.code, part: view(p) }, 409)
    }
    if (p.status < STATUSES.length - 1) p.status += 1
    return c.json(view(p))
  })

  // One step back, for correcting a mis-tap. Drawer-only in the UI:
  // the flow itself stays one-way. The same expectedStatus guard as
  // advance applies: a double tap must not step back twice either.
  app.post('/api/parts/:code/retreat', async (c) => {
    const body = await jsonBody(c)
    if (!body) return c.json({ error: 'bad body' }, 400)
    const exp = expectation(body, 'expectedStatus')
    if (exp.error) return c.json({ error: exp.error }, 400)
    const p = find(c.req.param('code'))
    if (!p) return c.json({ error: 'not found', code: c.req.param('code') }, 404)
    if (exp.value !== undefined && exp.value !== p.status) {
      return c.json({ error: 'status changed', code: p.code, part: view(p) }, 409)
    }
    if (p.status > 0) p.status -= 1
    return c.json(view(p))
  })

  app.post('/api/parts/:code/qty', async (c) => {
    const body = await jsonBody(c)
    if (!body) return c.json({ error: 'bad body' }, 400)
    const exp = expectation(body, 'expectedQty')
    if (exp.error) return c.json({ error: exp.error }, 400)
    const p = find(c.req.param('code'))
    if (!p) return c.json({ error: 'not found', code: c.req.param('code') }, 404)
    // Same guard as advance: a stale view of the stock answers 409
    // instead of applying the delta twice.
    if (exp.value !== undefined && exp.value !== p.qty) {
      return c.json({ error: 'qty changed', code: p.code, part: view(p) }, 409)
    }
    // Stock moves in whole pieces: a non-integer delta is a bad
    // request. The floor clamps at 0 (a minus stepper at zero is a
    // no-op); the ceiling refuses, so a large add is never silently
    // half-applied.
    if (typeof body.delta !== 'number' || !Number.isInteger(body.delta)) {
      return c.json({ error: 'bad qty', code: p.code, part: view(p) }, 400)
    }
    const next = p.qty + body.delta
    if (next > MAX_QTY) return c.json({ error: 'bad qty', code: p.code, part: view(p) }, 400)
    p.qty = Math.max(0, next)
    return c.json(view(p))
  })

  // Phase A: structured placement. level = shelf board, bin = slot on
  // the board, height = how high the board sits (low / mid / high).
  app.post('/api/parts/:code/location', async (c) => {
    const body = await jsonBody(c)
    if (!body) return c.json({ error: 'bad body' }, 400)
    const p = find(c.req.param('code'))
    if (!p) return c.json({ error: 'not found', code: c.req.param('code') }, 404)
    // The same integer rule as import (intField): Number() would
    // accept true, "2.0" and [2] here while import refuses them.
    const level = intField(body.level), bin = intField(body.bin)
    if (level === undefined || level === null || level < 1 || level > 9) return c.json({ error: 'bad level', code: p.code }, 400)
    if (bin === undefined || bin === null || bin < 1 || bin > 9) return c.json({ error: 'bad bin', code: p.code }, 400)
    if (body.height !== 'low' && body.height !== 'mid' && body.height !== 'high') return c.json({ error: 'bad height', code: p.code }, 400)
    p.level = level; p.bin = bin; p.height = body.height
    return c.json(view(p))
  })

  // Put the fictional sample back to its first state. Needed
  // whichever storage is chosen: advancing is one-way, so a local
  // shelf needs a way back. The public demo turns this off and lets
  // the Durable Object's alarm do the restoring instead.
  app.post('/api/reset', (c) => {
    if (demo) return c.json({ error: 'reset is disabled on the public demo' }, 403)
    // Back to the first state means the whole shelf: status, stock,
    // placement, the sample rows themselves after an import, and
    // the relations that came with them.
    shelfParts.splice(0, shelfParts.length, ...initialParts.map((p) => ({ ...p })))
    for (const k of Object.keys(shelf.bom)) delete shelf.bom[k]
    Object.assign(shelf.bom, copyBom(initialBom))
    return c.json({ ok: true })
  })

  // BOM, one level: the parent plus its direct children.
  app.get('/api/bom/:code', (c) => {
    const parent = find(c.req.param('code'))
    if (!parent) return c.json({ error: 'not found', code: c.req.param('code') }, 404)
    // hasOwn, not a plain lookup: a code like "constructor" is a
    // legal import, and bom[code] would find Object.prototype's
    // members instead of an empty child list.
    const children = (Object.hasOwn(shelf.bom, parent.code) ? shelf.bom[parent.code] : [])
      .flatMap((row) => {
        const child = find(row.code)
        return child ? [{ ...view(child), qtyPerParent: row.qty }] : []
      })
    return c.json({ parent: view(parent), children })
  })

  // All BOM relations, flat. The keifu-family adapter reads this shape.
  app.get('/api/relations', (c) => {
    // Edges only count while both ends are on the current shelf. After
    // an import replaces the shelf, stale edges must not outlive
    // their parts.
    const codes = new Set(shelfParts.map((p) => p.code))
    const edges = Object.entries(shelf.bom).flatMap(([parent, rows]) =>
      rows.filter((row) => codes.has(parent) && codes.has(row.code))
        .map((row) => ({ parent, child: row.code, qty: row.qty })))
    return c.json({ edges })
  })

  // Import replaces the shelf with the posted rows (sample scale
  // only: at most 200 rows, codes required, unknown fields dropped).
  // A posted row is untyped JSON; every field is validated below
  // before it is read, so the fields are named here as unknown.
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

  const isText = (v: unknown) => v === undefined || typeof v === 'string'

  app.post('/api/import', bodyLimit({ maxSize: 512 * 1024 }), async (c) => {
    if (demo) return c.json({ error: 'import is disabled on the public demo' }, 403)
    const body = (await c.req.json().catch(() => null)) as { parts?: ImportRow[] } | null
    const rows = Array.isArray(body?.parts) ? body.parts : null
    if (!rows || rows.length === 0 || rows.length > 200) return c.json({ error: 'bad rows' }, 400)
    const seen = new Set<string>()
    const clean: Part[] = []
    for (const r of rows) {
      // No silent reshaping anywhere: a present-but-invalid field
      // rejects the whole import, naming the row. Absent fields keep
      // defaults. That includes the code itself — an object here
      // would otherwise become the key "[object Object]". A row that
      // is not an object at all is refused before any field is read.
      if (!r || typeof r !== 'object' || Array.isArray(r)) return c.json({ error: 'bad code' }, 400)
      if (typeof r.code !== 'string') return c.json({ error: 'bad code' }, 400)
      const code = r.code.trim()
      if (!code || code.length > 40 || /[\s/]/.test(code)) return c.json({ error: 'bad code' }, 400)
      if (seen.has(code)) return c.json({ error: 'duplicate code', code }, 400)
      seen.add(code)
      if (r.status !== undefined && !intIn(r.status, 0, STATUSES.length - 1))
        return c.json({ error: 'bad status', code }, 400)
      if (r.qty !== undefined && !intIn(r.qty, 0, MAX_QTY))
        return c.json({ error: 'bad qty', code }, 400)
      for (const key of ['name', 'nameEn', 'nameIt', 'location', 'note', 'noteEn', 'noteIt'] as const) {
        if (!isText(r[key])) return c.json({ error: 'bad name', code }, 400)
      }
      // Placement follows the same rule as the location endpoint: an
      // integer in 1..9, never a silent clamp or a fractional bin.
      // Height too: an unknown word is refused, not rewritten to mid.
      if (r.level !== undefined && !intIn(r.level, 1, 9))
        return c.json({ error: 'bad level', code }, 400)
      if (r.bin !== undefined && !intIn(r.bin, 1, 9))
        return c.json({ error: 'bad bin', code }, 400)
      if (r.height !== undefined && r.height !== 'low' && r.height !== 'mid' && r.height !== 'high')
        return c.json({ error: 'bad height', code }, 400)
      clean.push({
        code,
        name: String(r.name || code),
        nameEn: String(r.nameEn || r.name || code),
        nameIt: String(r.nameIt || r.nameEn || r.name || code),
        status: intField(r.status) ?? 0,
        location: String(r.location || '-'),
        level: intField(r.level) ?? 1,
        bin: intField(r.bin) ?? 1,
        height: r.height === 'low' || r.height === 'mid' || r.height === 'high' ? r.height : 'mid',
        qty: intField(r.qty) ?? 0,
        note: String(r.note || ''),
        noteEn: String(r.noteEn || r.note || ''),
        noteIt: String(r.noteIt || r.note || ''),
      })
    }
    // Relations are data too: when the payload carries a relations
    // array, it replaces the shelf's relations wholesale (an empty
    // array clears them). When it carries none, the relations stay
    // as they are — a CSV has no way to express them, and dropping
    // them silently would be the reshaping this route refuses
    // elsewhere. Both ends must be rows of this import, qty is a
    // whole number of pieces, and a pair may appear once.
    let nextBom: Record<string, BomChild[]> | null = null
    const rawRelations = (body as { relations?: unknown }).relations
    if (rawRelations !== undefined) {
      if (!Array.isArray(rawRelations) || rawRelations.length > 500)
        return c.json({ error: 'bad relations' }, 400)
      nextBom = {}
      const pairs = new Set<string>()
      for (const e of rawRelations as { parent?: unknown; child?: unknown; qty?: unknown }[]) {
        const parent = typeof e?.parent === 'string' ? e.parent : ''
        const child = typeof e?.child === 'string' ? e.child : ''
        if (!seen.has(parent) || !seen.has(child) || parent === child || !intIn(e?.qty, 1, MAX_QTY))
          return c.json({ error: 'bad relation', code: parent || child }, 400)
        const key = parent + ' ' + child
        if (pairs.has(key)) return c.json({ error: 'bad relation', code: parent }, 400)
        pairs.add(key)
        ;(nextBom[parent] ||= []).push({ code: child, qty: intField(e.qty) as number })
      }
    }
    shelfParts.splice(0, shelfParts.length, ...clean)
    if (nextBom) {
      for (const k of Object.keys(shelf.bom)) delete shelf.bom[k]
      Object.assign(shelf.bom, nextBom)
    }
    return c.json({ ok: true, count: clean.length })
  })

  // The same read-only MCP tools as the stdio server, over HTTP
  // (Streamable HTTP, stateless). The tools read this app's shelf, so
  // on the deployed demo an AI client and the screen share one state.
  app.post('/mcp', bodyLimit({ maxSize: 64 * 1024 }), async (c) => {
    // Streamable HTTP housekeeping: a browser always sends Origin,
    // and a foreign one has no business here. MCP clients are not
    // browsers and usually send none.
    const origin = c.req.header('origin')
    if (origin) {
      try {
        if (new URL(origin).host !== new URL(c.req.url).host) return c.json({ error: 'bad origin' }, 403)
      } catch { return c.json({ error: 'bad origin' }, 403) }
    }
    const msg = await c.req.json().catch(() => null)
    if (!msg || typeof msg !== 'object' || Array.isArray(msg)) return c.json({ error: 'bad request' }, 400)
    const res = handleMcpMessage(shelf, msg)
    if (!res) return c.body(null, 202)
    return c.json(res)
  })
  // No server-sent events stream is offered; say so properly.
  app.get('/mcp', (c) => c.body(null, 405, { Allow: 'POST' }))

  return app
}
