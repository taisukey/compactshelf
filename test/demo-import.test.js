import { test } from 'node:test'
import assert from 'node:assert/strict'
import app from '../server/app.ts'
import demo from '../server/worker.ts'

const postJson = async (target, path, payload) => {
  const res = await target.request(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) })
  return { status: res.status, body: await res.json() }
}

test('public demo entry: import is refused, the flag is visible, reset still works', async () => {
  const list = await (await demo.request('/api/parts')).json()
  assert.equal(list.importDisabled, true)
  assert.equal(list.parts.length, 12)
  assert.equal((await postJson(demo, '/api/import', { parts: [{ code: 'X-1', name: 'x' }] })).status, 403)
  assert.equal((await demo.request('/api/reset', { method: 'POST' })).status, 200)
})

test('local entry: no flag, import works', async () => {
  const list = await (await app.request('/api/parts')).json()
  assert.equal(list.importDisabled, false)
  assert.equal((await postJson(app, '/api/import', { parts: [{ code: 'ONLY-1', name: 'one' }] })).status, 200)
  await app.request('/api/reset', { method: 'POST' })
  assert.equal((await (await app.request('/api/parts')).json()).parts.length, 12)
})
