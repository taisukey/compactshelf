import { test } from 'node:test'
import assert from 'node:assert/strict'
import { toKeifu, lineageOf } from '../src/keifu.js'
import { toCsv, parseCsv } from '../src/io.js'

const edges = [
  { parent: 'GWY-100', child: 'MCU-240', qty: 1 },
  { parent: 'GWY-100', child: 'ANT-240', qty: 2 },
  { parent: 'NOD-500', child: 'SEN-TH1', qty: 1 },
]

test('keifu adapter maps parts and edges without losing any', () => {
  const parts = [{ code: 'GWY-100', status: 2 }, { code: 'MCU-240', status: 3 }]
  const out = toKeifu(parts, edges)
  assert.equal(out.nodes.length, 2)
  assert.equal(out.edges.length, 3)
  assert.deepEqual(out.edges[1], { from: 'GWY-100', to: 'ANT-240', qty: 2 })
})

test('lineageOf splits parents and children for a middle part', () => {
  assert.deepEqual(lineageOf('GWY-100', edges).children.map((e) => e.child), ['MCU-240', 'ANT-240'])
  assert.deepEqual(lineageOf('MCU-240', edges).parents, ['GWY-100'])
  assert.deepEqual(lineageOf('SEN-TH1', edges).children, [])
})

test('csv round-trips a part row', () => {
  const rows = [{ code: 'A-1', name: 'ねじ', nameEn: 'screw', nameIt: 'vite', status: 1, location: 'A-01', level: 1, bin: 2, height: 'mid', qty: 5, note: '' }]
  const back = parseCsv(toCsv(rows))
  assert.equal(back.length, 1)
  assert.equal(back[0].code, 'A-1')
  assert.equal(back[0].name, 'ねじ')
  assert.equal(String(back[0].qty), '5')
})

test('csv export disarms formula cells', () => {
  const rows = [{ code: 'A-1', name: '=SUM(A1:A9)', nameEn: '', nameIt: '', status: 0, location: '', level: 1, bin: 1, height: 'mid', qty: 0, note: '' }]
  const csv = toCsv(rows)
  assert.ok(csv.includes("'=SUM(A1:A9)"), 'formula cell must gain a leading quote')
})
