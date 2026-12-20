import { test } from 'node:test'
import assert from 'node:assert/strict'
import app from '../server/local-app.ts'
import { ShelfDO } from '../server/worker.ts'

const fakeState = () => { let alarm = null; return { storage: { getAlarm: async () => alarm, setAlarm: async (t) => { alarm = t } }, booked: () => alarm } }
const demoState = fakeState()
const demo = new ShelfDO(demoState)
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

test('the alarm is booked once, by the first successful API change only', async () => {
  const st = fakeState()
  const d2 = new ShelfDO(st)
  await d2.fetch(new Request('http://demo/api/reset', { method: 'POST' })) // 403: no booking
  assert.equal(st.booked(), null)
  await d2.fetch(new Request('http://demo/mcp', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }) })) // a read: no booking
  assert.equal(st.booked(), null)
  await d2.fetch(new Request('http://demo/api/parts/ANT-240/advance', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ expectedStatus: 1 }) }))
  const first = st.booked()
  assert.ok(first && first > Date.now())
  await d2.fetch(new Request('http://demo/api/parts/ANT-240/advance', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ expectedStatus: 2 }) }))
  assert.equal(st.booked(), first) // a later change does not extend it
  await d2.alarm()
  const list = await (await d2.fetch(req('/api/parts'))).json()
  assert.equal(list.parts.find((p) => p.code === 'ANT-240').status, 1) // seed restored
})
