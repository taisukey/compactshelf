// compactshelf MCP server (stdio, read-only).
// Run: node server/mcp.ts  — tools: list_parts, search_parts,
// get_part, get_bom. The tool logic lives in server/mcp-core.ts and
// is shared with the HTTP endpoint (POST /mcp); this entry reads the
// sample data in this repository, as a local copy.

import { createInterface } from 'node:readline'
import { makeShelf } from './data.ts'
import { handleMcpMessage } from './mcp-core.ts'

process.stdout.on('error', () => process.exit(0))
const send = (obj: unknown) => process.stdout.write(JSON.stringify(obj) + '\n')
createInterface({ input: process.stdin }).on('line', (line) => {
  if (!line.trim()) return
  let msg
  try { msg = JSON.parse(line) } catch { return }
  const res = handleMcpMessage(makeShelf(), msg)
  if (res) send(res)
})
