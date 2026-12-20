// The read-only MCP tools, shared by both transports: the stdio
// server (server/mcp.ts, a local copy reading the sample data) and
// the HTTP endpoint POST /mcp (mounted by server/app.ts, reading the
// shelf that entry serves — on the deployed demo that is the one
// shared shelf, so the screen and the AI see the same state).
// Reading only, on purpose: there are no write tools at all.

import { bom, STATUSES, type Part } from './data.ts'

const view = (p: Part) => ({ ...p, statusLabel: STATUSES[p.status] })

export const TOOLS = [
  { name: 'list_parts', description: 'List every part on the shelf.', inputSchema: { type: 'object', properties: {} } },
  { name: 'search_parts', description: 'Search parts by code or name (Japanese, English, Italian).', inputSchema: { type: 'object', properties: { q: { type: 'string' } }, required: ['q'] } },
  { name: 'get_part', description: 'Get one part by code.', inputSchema: { type: 'object', properties: { code: { type: 'string' } }, required: ['code'] } },
  { name: 'get_bom', description: 'Get the direct child parts (one BOM level) of a part.', inputSchema: { type: 'object', properties: { code: { type: 'string' } }, required: ['code'] } },
]

// Tool arguments arrive as untyped JSON from the client; the fields
// each tool reads are picked off as unknown and coerced at the use site.
export function callTool(shelf: Part[], name: string, args: Record<string, unknown> = {}) {
  if (name === 'list_parts') return shelf.map(view)
  if (name === 'search_parts') {
    const q = String(args.q || '').toLowerCase()
    return shelf.filter((p) => [p.code, p.name, p.nameEn, p.nameIt]
      .some((v) => (v || '').toLowerCase().includes(q))).map(view)
  }
  if (name === 'get_part') {
    const p = shelf.find((x) => x.code === args.code)
    if (!p) throw new Error(`not found: ${args.code}`)
    return view(p)
  }
  if (name === 'get_bom') {
    const parent = shelf.find((x) => x.code === args.code)
    if (!parent) throw new Error(`not found: ${args.code}`)
    return {
      parent: view(parent),
      children: (bom[parent.code] || []).map((row) => {
        const child = shelf.find((x) => x.code === row.code)
        if (!child) throw new Error(`not found: ${row.code}`)
        return { ...view(child), qtyPerParent: row.qty }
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
export function handleMcpMessage(shelf: Part[], msg: McpMessage) {
  const { id, method, params } = msg
  if (id === undefined) return null // notification
  try {
    let result
    if (method === 'initialize') {
      result = {
        protocolVersion: params?.protocolVersion || '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: 'compactshelf', version: '0.0.1' },
      }
    } else if (method === 'tools/list') {
      result = { tools: TOOLS }
    } else if (method === 'tools/call') {
      const data = callTool(shelf, String(params?.name || ''), params?.arguments)
      result = { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] }
    } else if (method === 'ping') {
      result = {}
    } else {
      throw new Error(`unknown method: ${method}`)
    }
    return { jsonrpc: '2.0', id, result }
  } catch (e) {
    return { jsonrpc: '2.0', id, error: { code: -32000, message: e instanceof Error ? e.message || String(e) : String(e) } }
  }
}
