import { test } from 'node:test'
import assert from 'node:assert/strict'
import app from '../server/local-app.ts'

const get = async (path) => {
  const res = await app.request(path)
  return { status: res.status, body: await res.json() }
}
const post = async (path) => {
  const res = await app.request(path, { method: 'POST' })
  return { status: res.status, body: await res.json() }
}

test('lists the twelve fictional parts with four statuses', async () => {
  const { status, body } = await get('/api/parts')
  assert.equal(status, 200)
  assert.equal(body.parts.length, 12)
  assert.equal(body.statuses.length, 4)
})

test('search matches code and name, case-insensitively', async () => {
  assert.equal((await get('/api/parts?q=sen')).body.parts.length, 4) // codes SEN-* plus English 'sensor' names
  assert.equal((await get('/api/parts?q=' + encodeURIComponent('センサー'))).body.parts.length, 4)
  assert.equal((await get('/api/parts?q=no-such-part')).body.parts.length, 0)
})

test('unknown part is a 404', async () => {
  assert.equal((await get('/api/parts/ENG-100')).status, 404)
  assert.equal((await post('/api/parts/ENG-100/advance')).status, 404)
})

test('advance moves one step and stops at the last status', async () => {
  await post('/api/reset')
  let body = (await post('/api/parts/ENC-120/advance')).body
  assert.equal(body.status, 1)
  for (let i = 0; i < 5; i++) body = (await post('/api/parts/ENC-120/advance')).body
  assert.equal(body.status, 3)
  assert.equal(body.statusLabel, '出庫可')
})

test('qty moves by delta and never below zero', async () => {
  const res = await app.request('/api/parts/ENC-120/qty', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ delta: -999 }) })
  assert.equal((await res.json()).qty, 0)
  const res2 = await app.request('/api/parts/ENC-120/qty', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ delta: 18 }) })
  assert.equal((await res2.json()).qty, 18)
})

test('reset puts every part back to its first state', async () => {
  await post('/api/parts/GWY-100/advance')
  assert.equal((await post('/api/reset')).body.ok, true)
  const { body } = await get('/api/parts')
  const counts = [0, 0, 0, 0]
  for (const p of body.parts) counts[p.status]++
  assert.deepEqual(counts, [2, 2, 4, 4])
})

test('BOM returns the parent and its direct children', async () => {
  const { status, body } = await get('/api/bom/GWY-100')
  assert.equal(status, 200)
  assert.equal(body.parent.code, 'GWY-100')
  assert.equal(body.children.length, 5)
  assert.ok(body.children.every((c) => c.qtyPerParent >= 1))
  assert.equal((await get('/api/bom/NOPE-000')).status, 404)
})

test('retreat steps back once and stops at the first status', async () => {
  await post('/api/reset')
  await post('/api/parts/ENC-120/advance'); await post('/api/parts/ENC-120/advance')
  const back = await post('/api/parts/ENC-120/retreat')
  assert.equal(back.body.status, 1)
  await post('/api/parts/ENC-120/retreat'); await post('/api/parts/ENC-120/retreat')
  assert.equal((await get('/api/parts/ENC-120')).body.status, 0)
})

test('location moves a part to another level and bin', async () => {
  const postJson = async (path, payload) => {
    const res = await app.request(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) })
    return { status: res.status, body: await res.json() }
  }
  const ok = await postJson('/api/parts/ANT-240/location', { level: 3, bin: 2, height: 'low' })
  assert.equal(ok.status, 200)
  assert.equal(ok.body.level, 3); assert.equal(ok.body.bin, 2); assert.equal(ok.body.height, 'low')
  assert.equal((await postJson('/api/parts/ANT-240/location', { level: 0, bin: 1, height: 'low' })).status, 400)
  const found = await get('/api/parts?q=B-01-3')
  assert.ok(found.body.parts.some((x) => x.code === 'ANT-240'))
})

test('import keeps the structured placement', async () => {
  await post('/api/reset')
  // Own precondition (this used to borrow the location test's move):
  await app.request('/api/parts/ANT-240/location', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ level: 3, bin: 2, height: 'low' }) })
  const { body } = await get('/api/parts')
  const res = await app.request('/api/import', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ parts: body.parts }) })
  assert.equal(res.status, 200)
  const ant = (await get('/api/parts/ANT-240')).body
  assert.equal(ant.level, 3); assert.equal(ant.bin, 2); assert.equal(ant.height, 'low')
  assert.equal((await get('/api/parts')).body.parts.length, 12)
})

test('relations lists every BOM edge flat', async () => {
  const { status, body } = await get('/api/relations')
  assert.equal(status, 200)
  assert.equal(body.edges.length, 10)
  assert.ok(body.edges.every((e) => e.parent && e.child && e.qty >= 1))
})

test('the Workers entry (the Durable Object) serves the same API', async () => {
  const { ShelfDO } = await import('../server/worker.ts')
  const shelf = new ShelfDO({ storage: { getAlarm: async () => null, setAlarm: async () => {} } })
  const res = await shelf.fetch(new Request('http://demo/api/parts'))
  assert.equal(res.status, 200)
  assert.equal((await res.json()).parts.length, 12)
})

test('relations drop edges whose parts left the shelf', async () => {
  const postJson = async (path, payload) => { const res = await app.request(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) }); return { status: res.status, body: await res.json() } }
  await postJson('/api/import', { parts: [{ code: 'ONLY-1', name: 'one' }] })
  assert.equal((await get('/api/relations')).body.edges.length, 0)
  const dup = await postJson('/api/import', { parts: [{ code: 'D-1' }, { code: 'D-1' }] })
  assert.equal(dup.status, 400)
  const bad = await postJson('/api/import', { parts: [{ code: 'B-1', status: 99 }] })
  assert.equal(bad.status, 400)
  const badLevel = await postJson('/api/import', { parts: [{ code: 'B-2', level: 99 }] })
  assert.equal(badLevel.status, 400)
  assert.equal(badLevel.body.error, 'bad level')
  const fracBin = await postJson('/api/import', { parts: [{ code: 'B-3', bin: 2.7 }] })
  assert.equal(fracBin.status, 400)
  assert.equal(fracBin.body.error, 'bad bin')
  const badName = await postJson('/api/import', { parts: [{ code: 'B-4', name: { ja: 'x' } }] })
  assert.equal(badName.status, 400)
  assert.equal(badName.body.error, 'bad name')
  await post('/api/reset')
})


test('reset restores stock, placement and the sample rows themselves', async () => {
  const postJson = async (path, payload) => { const res = await app.request(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) }); return { status: res.status, body: await res.json() } }
  await post('/api/reset')
  const first = (await get('/api/parts/GWY-100')).body
  await postJson('/api/parts/GWY-100/qty', { delta: 50 })
  await postJson('/api/parts/GWY-100/location', { level: 9, bin: 9, height: 'high' })
  await post('/api/reset')
  const back = (await get('/api/parts/GWY-100')).body
  assert.equal(back.qty, first.qty)
  assert.equal(back.level, first.level); assert.equal(back.bin, first.bin); assert.equal(back.height, first.height)
  await postJson('/api/import', { parts: [{ code: 'ONLY-1', name: 'one', status: 2 }] })
  await post('/api/reset')
  const shelf = (await get('/api/parts')).body.parts
  assert.equal(shelf.length, 12)
  assert.ok(shelf.every((p) => Number.isInteger(p.status)))
})

test('BOM survives a partial import instead of failing', async () => {
  const postJson = async (path, payload) => { const res = await app.request(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) }); return { status: res.status, body: await res.json() } }
  await postJson('/api/import', { parts: [{ code: 'GWY-100', name: 'gateway' }] })
  const { status, body } = await get('/api/bom/GWY-100')
  assert.equal(status, 200)
  assert.equal(body.children.length, 0)
  await post('/api/reset')
  assert.equal((await get('/api/parts')).body.parts.length, 12)
})

test('advance and qty honour expectations: a stale view answers 409 and changes nothing', async () => {
  await post('/api/reset')
  const postJson = async (path, payload) => { const res = await app.request(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) }); return { status: res.status, body: await res.json() } }
  const before = (await get('/api/parts/ANT-240')).body
  const stale = await postJson('/api/parts/ANT-240/advance', { expectedStatus: (before.status + 1) % 4 })
  assert.equal(stale.status, 409)
  assert.equal(stale.body.part.status, before.status)
  assert.equal(stale.body.code, 'ANT-240')
  const ok = await postJson('/api/parts/ANT-240/advance', { expectedStatus: before.status })
  assert.equal(ok.status, 200)
  assert.equal(ok.body.status, before.status + 1)
  const qtyStale = await postJson('/api/parts/ANT-240/qty', { delta: 5, expectedQty: before.qty + 9 })
  assert.equal(qtyStale.status, 409)
  assert.equal((await get('/api/parts/ANT-240')).body.qty, before.qty)
  await post('/api/reset')
})

test('retreat honours expectedStatus, and qty is capped', async () => {
  await post('/api/reset')
  const postJson = async (path, payload) => { const res = await app.request(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) }); return { status: res.status, body: await res.json() } }
  await postJson('/api/parts/ANT-240/advance', { expectedStatus: 1 })
  const stale = await postJson('/api/parts/ANT-240/retreat', { expectedStatus: 1 })
  assert.equal(stale.status, 409)
  const okBack = await postJson('/api/parts/ANT-240/retreat', { expectedStatus: 2 })
  assert.equal(okBack.status, 200)
  assert.equal(okBack.body.status, 1)
  const cap = await postJson('/api/parts/ANT-240/qty', { delta: 100000 })
  assert.equal(cap.status, 400)
  await post('/api/reset')
})

test('import refuses what it used to reshape silently', async () => {
  await post('/api/reset')
  const bad = async (row, error) => {
    const res = await app.request('/api/import', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ parts: [row] }) })
    assert.equal(res.status, 400)
    assert.equal((await res.json()).error, error)
  }
  await bad({ code: 'BIG-1', qty: 10000 }, 'bad qty')
  await bad({ code: 'FRC-1', qty: 2.5 }, 'bad qty')
  await bad({ code: { x: 1 } }, 'bad code')
  await bad({ code: 'A/B' }, 'bad code')
  await bad({ code: 'HGT-1', height: 'tall' }, 'bad height')
  await bad({ code: 'LOC-1', location: 42 }, 'bad name')
  await post('/api/reset')
})

test('qty delta must be a whole number; expectations must be integers', async () => {
  await post('/api/reset')
  const postJson = async (path, payload) => { const res = await app.request(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) }); return { status: res.status, body: await res.json() } }
  assert.equal((await postJson('/api/parts/ANT-240/qty', { delta: 0.5 })).status, 400)
  assert.equal((await postJson('/api/parts/ANT-240/qty', { delta: 'abc' })).status, 400)
  assert.equal((await postJson('/api/parts/ANT-240/advance', { expectedStatus: null })).status, 400)
  assert.equal((await postJson('/api/parts/ANT-240/qty', { delta: 1, expectedQty: null })).status, 400)
  await post('/api/reset')
})

test('import refuses a null or non-object row instead of crashing', async () => {
  await post('/api/reset')
  for (const parts of [[null], [42], ['x'], [[]]]) {
    const res = await app.request('/api/import', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ parts }) })
    assert.equal(res.status, 400, JSON.stringify(parts))
  }
  await post('/api/reset')
})

test('BOM lookup survives prototype-chain codes', async () => {
  await post('/api/reset')
  const res = await app.request('/api/import', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ parts: [{ code: '__proto__' }, { code: 'constructor' }] }) })
  assert.equal(res.status, 200)
  for (const code of ['__proto__', 'constructor']) {
    const bomRes = await app.request(`/api/bom/${code}`)
    assert.equal(bomRes.status, 200, code)
    assert.deepEqual((await bomRes.json()).children, [])
  }
  await post('/api/reset')
})

test('import accepts the numeric strings its own CSV flow sends', async () => {
  await post('/api/reset')
  // parseCsv returns every cell as a string; the UI posts those rows
  // as they are. Integer fields written as digits are numbers in
  // text form, not invalid values.
  const rows = [{ code: 'VIB-300', name: 'Vibration sensor node', status: '1', location: 'F-01', level: '2', bin: '1', height: 'mid', qty: '4' }]
  const res = await app.request('/api/import', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ parts: rows }) })
  assert.equal(res.status, 200)
  const vib = (await get('/api/parts/VIB-300')).body
  assert.equal(vib.status, 1); assert.equal(vib.qty, 4); assert.equal(vib.level, 2); assert.equal(vib.bin, 1)
  // Text that is not an integer is still refused, in any field.
  for (const [patch, error] of [[{ status: 'soon' }, 'bad status'], [{ qty: '2.5' }, 'bad qty'], [{ level: '' }, 'bad level'], [{ bin: '1.0' }, 'bad bin']]) {
    const bad = await app.request('/api/import', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ parts: [{ code: 'BAD-1', ...patch }] }) })
    assert.equal(bad.status, 400, JSON.stringify(patch))
    assert.equal((await bad.json()).error, error)
  }
  await post('/api/reset')
})

test('mutation bodies must be JSON objects when a body is sent at all', async () => {
  await post('/api/reset')
  // c.req.json() resolves to null for a literal null body instead of
  // rejecting, and primitives pass straight through: reading fields
  // off them crashed (null) or silently advanced the part.
  for (const path of ['/api/parts/ANT-240/advance', '/api/parts/ANT-240/retreat', '/api/parts/ANT-240/qty', '/api/parts/ANT-240/location']) {
    for (const bad of ['null', '12345', '"x"', '[1,2]', '{oops']) {
      const res = await app.request(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: bad })
      assert.equal(res.status, 400, `${path} body=${bad}`)
      assert.equal((await res.json()).error, 'bad body')
    }
  }
  const ant = (await get('/api/parts/ANT-240')).body
  assert.equal(ant.status, 1)
  assert.equal(ant.level, 1)
  await post('/api/reset')
})

test('location reads integers the import way, not with Number()', async () => {
  await post('/api/reset')
  const loc = async (payload) => {
    const res = await app.request('/api/parts/ANT-240/location', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) })
    return res.status
  }
  assert.equal(await loc({ level: true, bin: 1, height: 'mid' }), 400)
  assert.equal(await loc({ level: '2.0', bin: 1, height: 'mid' }), 400)
  assert.equal(await loc({ level: [2], bin: 1, height: 'mid' }), 400)
  assert.equal(await loc({ level: '2', bin: '1', height: 'mid' }), 200)
  await post('/api/reset')
})

test('import can replace the BOM relations; without them they stay', async () => {
  await post('/api/reset')
  const postJson = async (path, payload) => { const res = await app.request(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) }); return { status: res.status, body: await res.json() } }
  const rows = [{ code: 'P-1', name: 'Parent' }, { code: 'C-1', name: 'Child' }]
  const withRel = await postJson('/api/import', { parts: rows, relations: [{ parent: 'P-1', child: 'C-1', qty: 3 }] })
  assert.equal(withRel.status, 200)
  let rel = await get('/api/relations')
  assert.deepEqual(rel.body.edges, [{ parent: 'P-1', child: 'C-1', qty: 3 }])
  const bomRes = await get('/api/bom/P-1')
  assert.equal(bomRes.body.children[0].qtyPerParent, 3)
  // A dangling end is refused, naming the parent.
  const bad = await postJson('/api/import', { parts: rows, relations: [{ parent: 'P-1', child: 'GHOST', qty: 1 }] })
  assert.equal(bad.status, 400)
  assert.equal(bad.body.error, 'bad relation')
  // No relations key: the parts are replaced, the relations stay.
  await postJson('/api/import', { parts: rows })
  rel = await get('/api/relations')
  assert.equal(rel.body.edges.length, 1)
  // An empty relations array clears them.
  await postJson('/api/import', { parts: rows, relations: [] })
  rel = await get('/api/relations')
  assert.equal(rel.body.edges.length, 0)
  await post('/api/reset')
  rel = await get('/api/relations')
  assert.equal(rel.body.edges.length, 10) // the sample's relations are back
})
