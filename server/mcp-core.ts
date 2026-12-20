// The read-only MCP tools, shared by both transports: the stdio
// server (server/mcp.ts, a local copy reading the sample data) and
// the HTTP endpoint POST /mcp (mounted by server/app.ts, reading the
// shelf that entry serves — on the deployed demo that is the one
// shared shelf, so the screen and the AI see the same state).
// Reading only, on purpose: there are no write tools at all.

import { STATUSES, type Part, type Shelf } from './data.ts'

const STATUS_EN = ['Awaiting intake', 'Inspecting', 'Shelved', 'Ready to ship']

export const view = (p: Part) => ({ ...p, statusLabel: STATUSES[p.status], statusLabelEn: STATUS_EN[p.status] })

// The one search predicate, shared by the HTTP API and search_parts:
// code, names in three languages, location, and the composite
// zone-level-bin form.
export function searchParts(shelf: Shelf, q: string) {
  const needle = q.trim().toLowerCase()
  if (!needle) return shelf.parts
  return shelf.parts.filter(
    (p) =>
      p.code.toLowerCase().includes(needle) ||
      p.name.toLowerCase().includes(needle) ||
      p.nameEn.toLowerCase().includes(needle) ||
      (p.nameIt || '').toLowerCase().includes(needle) ||
      p.location.toLowerCase().includes(needle) ||
      `${p.location}-${p.level}-${p.bin}`.toLowerCase().includes(needle),
  )
}

const READ_ONLY = { annotations: { readOnlyHint: true } }
export const TOOLS = [
  { name: 'list_parts', ...READ_ONLY, description: 'List every part on the shelf.', inputSchema: { type: 'object', properties: {} } },
  { name: 'search_parts', ...READ_ONLY, description: 'Search parts by code or name (Japanese, English, Italian).', inputSchema: { type: 'object', properties: { q: { type: 'string' } } } },
  { name: 'get_part', ...READ_ONLY, description: 'Get one part by code.', inputSchema: { type: 'object', properties: { code: { type: 'string' } }, required: ['code'] } },
  { name: 'get_bom', ...READ_ONLY, description: 'Get the direct child parts (one BOM level) of a part.', inputSchema: { type: 'object', properties: { code: { type: 'string' } }, required: ['code'] } },
]

// Tool arguments arrive as untyped JSON from the client; the fields
// each tool reads are picked off as unknown and coerced at the use site.
export function callTool(shelf: Shelf, name: string, args: Record<string, unknown> = {}) {
  if (name === 'list_parts') return shelf.parts.map(view)
  if (name === 'search_parts') {
    return searchParts(shelf, String(args.q || '')).map(view)
  }
  if (name === 'get_part') {
    const p = shelf.parts.find((x) => x.code === args.code)
    if (!p) throw new Error(`not found: ${args.code}`)
    return view(p)
  }
  if (name === 'get_bom') {
    const parent = shelf.parts.find((x) => x.code === args.code)
    if (!parent) throw new Error(`not found: ${args.code}`)
    return {
      parent: view(parent),
      children: (Object.hasOwn(shelf.bom, parent.code) ? shelf.bom[parent.code] : []).flatMap((row) => {
        const child = shelf.parts.find((x) => x.code === row.code)
        return child ? [{ ...view(child), qtyPerParent: row.qty }] : []
      }),
    }
  }
  throw new Error(`unknown tool: ${name}`)
}

interface McpMessage {
  id?: unknown
  method?: string
  params?: { protocolVersion?: string; name?: string; arguments?: Record<string, unknown> }
}

// One JSON-RPC message in, one response object out (null for
// notifications). Stateless: no session is kept between calls, which
// the Streamable HTTP transport allows.
const SUPPORTED_PROTOCOLS = ['2024-11-05', '2025-03-26', '2025-06-18']

export function handleMcpMessage(shelf: Shelf, msg: McpMessage) {
  const { id, method, params } = msg
  if (id === undefined) return null // notification
  if (method === 'initialize') {
    const asked = params?.protocolVersion
    const protocolVersion = asked && SUPPORTED_PROTOCOLS.includes(asked) ? asked : SUPPORTED_PROTOCOLS[0]
    return { jsonrpc: '2.0', id, result: { protocolVersion, capabilities: { tools: {} }, serverInfo: { name: 'compactshelf', version: '0.0.1' } } }
  }
  if (method === 'tools/list') {
    return { jsonrpc: '2.0', id, result: { tools: TOOLS } }
  }
  if (method === 'tools/call') {
    // A failed tool is a result with isError, not a protocol error:
    // the calling model can read the message and correct itself.
    const raw = params?.arguments
    const args = raw && typeof raw === 'object' ? raw : {}
    try {
      const data = callTool(shelf, String(params?.name || ''), args)
      return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] } }
    } catch (e) {
      const message = e instanceof Error ? e.message || String(e) : String(e)
      return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: message }], isError: true } }
    }
  }
  if (method === 'ping') {
    return { jsonrpc: '2.0', id, result: {} }
  }
  return { jsonrpc: '2.0', id, error: { code: -32601, message: `unknown method: ${method}` } }
}
