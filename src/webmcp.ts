// WebMCP: the same four read tools as the MCP server, offered to
// an AI agent that lives in the visitor's own browser.
//
// WebMCP is a W3C Community Group draft (editors at Google and
// Microsoft), not a finished standard; as of December 2026 Chrome
// runs it as an origin trial, Edge likewise, and a few browser
// agents (ChatGPT's built-in browser, Opera's AI) can call the
// tools. The API shape has moved more than once, so this module
// is progressive enhancement only: it feature-detects
// document.modelContext, registers when it is there, and is a
// complete no-op everywhere else. The human screen is untouched
// either way, and a failure here must never break the page.
//
// The tools mirror server/mcp-core.ts — same names, descriptions
// and input shapes — and read through the same HTTP routes the
// screen itself uses, so the agent sees the shelf exactly as the
// visitor sees it, in the same state. Reading only, like the MCP
// server: no tool here can change anything.

// The draft API, typed just far enough for this file. The real
// surface lives on document.modelContext, which the DOM lib does
// not know yet.
interface WebMcpTool {
  name: string
  description: string
  inputSchema: Record<string, unknown>
  execute: (args: Record<string, unknown>) => Promise<unknown>
}

interface ModelContext {
  registerTool: (tool: WebMcpTool) => Promise<void>
}

async function getJson(path: string, code?: string) {
  const res = await fetch(path)
  if (res.status === 404 && code !== undefined) throw new Error(`not found: ${code}`)
  if (!res.ok) throw new Error(`request failed: ${res.status} ${path}`)
  return res.json()
}

const TOOLS: WebMcpTool[] = [
  {
    name: 'list_parts',
    description: 'List every part on the shelf.',
    inputSchema: { type: 'object', properties: {} },
    execute: async () => (await getJson('/api/parts?q=')).parts,
  },
  {
    name: 'search_parts',
    description: 'Search parts by code or name (Japanese, English, Italian).',
    inputSchema: { type: 'object', properties: { q: { type: 'string' } } },
    execute: async (args) => (await getJson(`/api/parts?q=${encodeURIComponent(String(args.q || ''))}`)).parts,
  },
  {
    name: 'get_part',
    description: 'Get one part by code.',
    inputSchema: { type: 'object', properties: { code: { type: 'string' } }, required: ['code'] },
    execute: async (args) => getJson(`/api/parts/${encodeURIComponent(String(args.code))}`, String(args.code)),
  },
  {
    name: 'get_bom',
    description: 'Get the direct child parts (one BOM level) of a part.',
    inputSchema: { type: 'object', properties: { code: { type: 'string' } }, required: ['code'] },
    execute: async (args) => getJson(`/api/bom/${encodeURIComponent(String(args.code))}`, String(args.code)),
  },
]

// Register once, at startup. The app has no teardown lifecycle to
// hang an AbortSignal on, and a page close ends the tools anyway,
// so there is nothing to unregister. Registration is awaited tool
// by tool and failures are swallowed: a draft API changing under
// us should cost the agent its tools, never the visitor the page.
export async function registerWebMcpTools() {
  const mc = (document as Document & { modelContext?: ModelContext }).modelContext
  if (!mc || typeof mc.registerTool !== 'function') return
  try {
    for (const tool of TOOLS) await mc.registerTool(tool)
  } catch { /* progressive enhancement: stay silent, stay a shelf */ }
}
