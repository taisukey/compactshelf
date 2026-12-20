// The MCP server is a separate process speaking newline-delimited
// JSON-RPC on stdio, so these tests spawn it and talk the protocol,
// the same way a real MCP client would.
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'

const serverPath = fileURLToPath(new URL('../server/mcp.ts', import.meta.url))
const proc = spawn(process.execPath, [serverPath], { stdio: ['pipe', 'pipe', 'inherit'] })
const pending = new Map()
let nextId = 0
createInterface({ input: proc.stdout }).on('line', (line) => {
  const msg = JSON.parse(line)
  const settle = pending.get(msg.id)
  if (settle) { pending.delete(msg.id); settle(msg) }
})
function rpc(method, params) {
  const id = ++nextId
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`no answer for ${method}`)) }, 10000)
    pending.set(id, (msg) => { clearTimeout(timer); resolve(msg) })
    proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n')
  })
}
after(() => proc.kill())

// tools/call wraps its payload as one text block of JSON.
const callTool = async (name, args) => {
  const msg = await rpc('tools/call', { name, arguments: args })
  return msg
}
const callData = async (name, args) => {
  const msg = await callTool(name, args)
  assert.equal(msg.error, undefined)
  assert.equal(msg.result.content[0].type, 'text')
  return JSON.parse(msg.result.content[0].text)
}

test('initialize answers with the compactshelf server info', async () => {
  const msg = await rpc('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'test', version: '0' } })
  assert.equal(msg.error, undefined)
  assert.equal(msg.result.serverInfo.name, 'compactshelf')
  assert.equal(msg.result.protocolVersion, '2024-11-05')
})

test('tools/list offers the four read-only tools', async () => {
  const msg = await rpc('tools/list', {})
  assert.equal(msg.error, undefined)
  assert.deepEqual(msg.result.tools.map((t) => t.name).sort(), ['get_bom', 'get_part', 'list_parts', 'search_parts'])
})

test('list_parts returns the whole shelf', async () => {
  const rows = await callData('list_parts', {})
  assert.equal(rows.length, 12)
})

test('search_parts finds SEN-CO2 by code', async () => {
  const rows = await callData('search_parts', { q: 'SEN-CO2' })
  assert.equal(rows.length, 1)
  assert.equal(rows[0].code, 'SEN-CO2')
  assert.equal(rows[0].location, 'C-02')
  assert.equal(rows[0].statusLabel, '棚入れ済み')
})

test('search_parts without q does not crash and lists everything', async () => {
  const rows = await callData('search_parts', {})
  assert.equal(rows.length, 12)
})

test('get_bom returns the five children of GWY-100 with quantities', async () => {
  const bom = await callData('get_bom', { code: 'GWY-100' })
  assert.equal(bom.parent.code, 'GWY-100')
  assert.equal(bom.children.length, 5)
  const antenna = bom.children.find((c) => c.code === 'ANT-240')
  assert.equal(antenna.qtyPerParent, 2)
})

test('an unknown tool name comes back as an isError result, not a protocol error', async () => {
  const msg = await callTool('no_such_tool', {})
  assert.equal(msg.error, undefined)
  assert.equal(msg.result.isError, true)
  assert.match(msg.result.content[0].text, /unknown tool: no_such_tool/)
})

test('get_part with an unknown code comes back as an isError result', async () => {
  const msg = await callTool('get_part', { code: 'NOPE-999' })
  assert.equal(msg.error, undefined)
  assert.equal(msg.result.isError, true)
  assert.equal(msg.result.content[0].text, 'not found: NOPE-999')
})
