// The CLI is a third face on the same shelf: it talks HTTP to a
// running server, so these tests spawn the real server and run the
// real CLI as a child process, the way a person in a terminal does.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { spawn, execFile } from 'node:child_process'
import { promisify } from 'node:util'

const run = promisify(execFile)
const PORT = 8921
const URL = `http://localhost:${PORT}`
let server

const cli = (...args) => run('node', ['server/cli.ts', '--url', URL, ...args]).then((r) => r.stdout)
const cliFails = (...args) => run('node', ['server/cli.ts', '--url', URL, ...args]).then(
  () => { throw new Error('expected the CLI to fail') }, (e) => e)

before(async () => {
  server = spawn('node', ['server/index.ts'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' })
  for (let i = 0; i < 40; i++) {
    try { const r = await fetch(`${URL}/api/parts`); if (r.ok) break } catch {}
    await new Promise((r) => setTimeout(r, 250))
  }
})
after(() => server?.kill())

test('list shows the whole shelf', async () => {
  const out = await cli('list')
  assert.match(out, /GWY-100/)
  assert.match(out, /12 parts/)
})

test('show prints the part, its parent and its children', async () => {
  const out = await cli('show', 'GWY-100')
  assert.match(out, /child\s+ANT-240 x2/)
  const child = await cli('show', 'SEN-TH1')
  assert.match(child, /parent\s+NOD-500 x1/)
})

test('bom prints the per-parent quantities, not the stock', async () => {
  const out = await cli('bom', 'NOD-500')
  assert.match(out, /SEN-TH1\s+温湿度センサー\s+x1/)
})

test('advance and retreat move the part and report the step', async () => {
  assert.match(await cli('advance', 'ANT-240'), /検品中 -> 棚入れ済み/)
  assert.match(await cli('retreat', 'ANT-240'), /棚入れ済み -> 検品中/)
})

test('qty moves the count and reports it', async () => {
  assert.match(await cli('qty', 'ANT-240', '+5'), /qty 80 -> 85/)
  assert.match(await cli('qty', 'ANT-240', '-5'), /qty 85 -> 80/)
})

test('an unknown part exits non-zero and names it', async () => {
  const e = await cliFails('show', 'NOPE-999')
  assert.equal(e.code, 2)
  assert.match(e.stderr, /NOPE-999/)
})
