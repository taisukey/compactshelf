// compactshelf MCP server (stdio, read-only).
// Run: node server/mcp.js   — tools: list_parts, search_parts,
// get_part, get_bom. Reading only, on purpose: the sample stays
// a sample, and writing belongs to the full product.

import { createInterface } from 'node:readline'
import { parts, bom, STATUSES, type Part } from './data.ts'

const view = (p: Part) => ({ ...p, statusLabel: STATUSES[p.status] })
const TOOLS = [
  { name: 'list_parts', description: 'List every part on the shelf.', inputSchema: { type: 'object', properties: {} } },
  { name: 'search_parts', description: 'Search parts by code or name (Japanese, English, Italian).', inputSchema: { type: 'object', properties: { q: { type: 'string' } }, required: ['q'] } },
  { name: 'get_part', description: 'Get one part by code.', inputSchema: { type: 'object', properties: { code: { type: 'string' } }, required: ['code'] } },
  { name: 'get_bom', description: 'Get the direct child parts (one BOM level) of a part.', inputSchema: { type: 'object', properties: { code: { type: 'string' } }, required: ['code'] } },
]

// Tool arguments arrive as untyped JSON from the client; the fields
// each tool reads are picked off as unknown and coerced at the use site.
function call(name: string, args: Record<string, unknown> = {}) {
  if (name === 'list_parts') return parts.map(view)
  if (name === 'search_parts') {
    const q = String(args.q || '').toLowerCase()
    return parts.filter((p) => [p.code, p.name, p.nameEn, p.nameIt]
      .some((v) => (v || '').toLowerCase().includes(q))).map(view)
  }
  if (name === 'get_part') {
    const p = parts.find((x) => x.code === args.code)
    if (!p) throw new Error(`not found: ${args.code}`)
    return view(p)
  }
  if (name === 'get_bom') {
    const parent = parts.find((x) => x.code === args.code)
    if (!parent) throw new Error(`not found: ${args.code}`)
    return {
      parent: view(parent),
      children: (bom[parent.code] || []).map((row) => {
        const child = parts.find((x) => x.code === row.code)
        if (!child) throw new Error(`not found: ${row.code}`)
        return { ...view(child), qtyPerParent: row.qty }
      }),
    }
  }
  throw new Error(`unknown tool: ${name}`)
}

process.stdout.on('error', () => process.exit(0))
const send = (obj: unknown) => process.stdout.write(JSON.stringify(obj) + '\n')
createInterface({ input: process.stdin }).on('line', (line) => {
  if (!line.trim()) return
  let msg
  try { msg = JSON.parse(line) } catch { return }
  const { id, method, params } = msg
  if (id === undefined) return // notification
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
      const data = call(params.name, params.arguments)
      result = { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] }
    } else if (method === 'ping') {
      result = {}
    } else {
      throw new Error(`unknown method: ${method}`)
    }
    send({ jsonrpc: '2.0', id, result })
  } catch (e) {
    send({ jsonrpc: '2.0', id, error: { code: -32000, message: e instanceof Error ? e.message || String(e) : String(e) } })
  }
})
