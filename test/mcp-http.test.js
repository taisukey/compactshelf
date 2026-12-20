import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildApp } from '../server/app.ts'
import { parts } from '../server/data.ts'

const shelf = parts.map((p) => ({ ...p }))
const app = buildApp(shelf)
const rpc = async (method, params) => {
  const res = await app.request('/mcp', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) })
  return { status: res.status, body: await res.json() }
}

test('HTTP MCP: initialize and tools/list offer the four read-only tools', async () => {
  const init = await rpc('initialize', { protocolVersion: '2024-11-05' })
  assert.equal(init.status, 200)
  assert.equal(init.body.result.serverInfo.name, 'compactshelf')
  const list = await rpc('tools/list')
  assert.deepEqual(list.body.result.tools.map((t) => t.name), ['list_parts', 'search_parts', 'get_part', 'get_bom'])
})

test('HTTP MCP reads the same shelf the API writes', async () => {
  const before = await rpc('tools/call', { name: 'get_part', arguments: { code: 'ANT-240' } })
  const statusBefore = JSON.parse(before.body.result.content[0].text).status
  await app.request('/api/parts/ANT-240/advance', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ expectedStatus: statusBefore }) })
  const after = await rpc('tools/call', { name: 'get_part', arguments: { code: 'ANT-240' } })
  assert.equal(JSON.parse(after.body.result.content[0].text).status, statusBefore + 1)
})

test('HTTP and stdio tool lists are the same four tools', async () => {
  const { TOOLS } = await import('../server/mcp-core.ts')
  const list = await rpc('tools/list')
  assert.deepEqual(list.body.result.tools, TOOLS)
})
