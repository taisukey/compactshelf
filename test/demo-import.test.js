import { test } from 'node:test'
import assert from 'node:assert/strict'
import app from '../server/app.ts'
import { ShelfDO } from '../server/worker.ts'

const demo = new ShelfDO()
const req = (path, payload) => payload === undefined
  ? new Request('http://demo' + path)
  : new Request('http://demo' + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) })

test('public demo entry: import and reset are refused, the flag is visible', async () => {
  const list = await (await demo.fetch(req('/api/parts'))).json()
  assert.equal(list.demoMode, true)
  assert.equal(list.parts.length, 12)
  assert.equal((await demo.fetch(new Request('http://demo/api/import', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ parts: [{ code: 'X-1', name: 'x' }] }) }))).status, 403)
  assert.equal((await demo.fetch(new Request('http://demo/api/reset', { method: 'POST' }))).status, 403)
})

test('local entry: no flag, import works', async () => {
  const list = await (await app.request('/api/parts')).json()
  assert.equal(list.demoMode, false)
  const res = await app.request('/api/import', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ parts: [{ code: 'ONLY-1', name: 'one' }] }) })
  assert.equal(res.status, 200)
  await app.request('/api/reset', { method: 'POST' })
  assert.equal((await (await app.request('/api/parts')).json()).parts.length, 12)
})
