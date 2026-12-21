// compactshelf CLI — a thin terminal face on the same shelf the
// browser and the MCP tools use. It talks HTTP to a running server
// (the local one by default), so the state it shows is the state
// the screen shows. No dependencies; run it with the repo's Node:
//
//   node server/cli.ts list
//   node server/cli.ts show GWY-100
//   node server/cli.ts bom GWY-100
//   node server/cli.ts search センサー
//   node server/cli.ts advance ANT-240
//   node server/cli.ts retreat ANT-240
//   node server/cli.ts qty ANT-240 +5
//   node server/cli.ts --url https://shelf.studiotico.com list
//
// Writes carry the part's current status / quantity as the
// expectation, the same promise the screen makes: if the shelf
// moved under you, the server answers 409 and nothing changes.

type Part = {
  code: string; name: string; status: number; location: string
  level: number; bin: number; height: string; qty: number; note: string
}
type ShelfPayload = { statuses: string[]; parts: Part[]; demoMode?: boolean }
type Bom = { parent: { code: string }; children: { code: string; name: string; qtyPerParent: number; status: number }[] }

const args = process.argv.slice(2)
let base = 'http://localhost:8787'
const urlAt = args.indexOf('--url')
if (urlAt >= 0) { base = args[urlAt + 1].replace(/\/$/, ''); args.splice(urlAt, 2) }
const [cmd, a1, a2] = args

async function call(path: string, init?: RequestInit): Promise<any> {
  let res: Response
  try { res = await fetch(base + path, init) }
  catch { console.error(`cannot reach the shelf at ${base} — is the server running?`); process.exit(1) }
  const body: any = await res.json().catch(() => ({}))
  if (!res.ok) {
    console.error(`${res.status} ${body.error ?? 'error'}${body.code ? ` (${body.code})` : ''}`)
    if (res.status === 409 && body.part) console.error(`  current: ${body.part.code} status=${body.part.status} qty=${body.part.qty}`)
    process.exit(2)
  }
  return body
}

const shelf = (): Promise<ShelfPayload> => call('/api/parts')
const pad = (s: string, n: number) => { // width by terminal columns, CJK counts double
  let w = 0; for (const ch of s) w += ch.charCodeAt(0) > 0x2e7f ? 2 : 1
  return s + ' '.repeat(Math.max(2, n - w))
}

async function list() {
  const { statuses, parts } = await shelf()
  console.log(`${pad('CODE', 10)}${pad('NAME', 26)}${pad('STATUS', 12)}${pad('SHELF', 8)}${pad('QTY', 6)}`)
  for (const p of parts) console.log(`${pad(p.code, 10)}${pad(p.name, 26)}${pad(statuses[p.status], 12)}${pad(p.location, 8)}${pad(String(p.qty), 6)}`)
  console.log(`${parts.length} parts`)
}

async function show(code: string) {
  const { statuses, parts } = await shelf()
  const p = parts.find((x) => x.code === code)
  if (!p) { console.error(`no such part: ${code}`); process.exit(2) }
  const { edges: rel }: { edges: { parent: string; child: string; qty: number }[] } = await call('/api/relations')
  const parents = rel.filter((r) => r.child === code)
  const children = rel.filter((r) => r.parent === code)
  console.log(`${p.code}  ${p.name}`)
  console.log(`  status  ${statuses[p.status]}`)
  console.log(`  shelf   ${p.location} (level ${p.level}, bin ${p.bin}, ${p.height})`)
  console.log(`  qty     ${p.qty}`)
  if (p.note) console.log(`  note    ${p.note}`)
  for (const r of parents) console.log(`  parent  ${r.parent} x${r.qty}`)
  for (const r of children) {
    const c = parts.find((x) => x.code === r.child)
    console.log(`  child   ${r.child} x${r.qty}  ${c ? statuses[c.status] : '?'}`)
  }
}

async function bom(code: string) {
  const { statuses } = await shelf()
  const b: Bom = await call(`/api/bom/${encodeURIComponent(code)}`)
  if (!b.children.length) { console.log(`${code}: no children`); return }
  console.log(`${code}`)
  for (const c of b.children) console.log(`  ${pad(c.code, 10)}${pad(c.name, 26)}x${c.qtyPerParent}  ${statuses[c.status]}`)
}

async function search(q: string) {
  const { statuses, parts } = await shelf()
  const needle = q.toLowerCase()
  const hits = parts.filter((p) => [p.code, p.name, p.location].some((v) => v.toLowerCase().includes(needle)))
  for (const p of hits) console.log(`${pad(p.code, 10)}${pad(p.name, 26)}${pad(statuses[p.status], 12)}${pad(p.location, 8)}qty ${p.qty}`)
  console.log(`${hits.length} hits`)
}

async function step(code: string, dir: 'advance' | 'retreat') {
  const { parts } = await shelf()
  const p = parts.find((x) => x.code === code)
  if (!p) { console.error(`no such part: ${code}`); process.exit(2) }
  const after: Part = await call(`/api/parts/${encodeURIComponent(code)}/${dir}`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ expectedStatus: p.status }),
  })
  const { statuses } = await shelf()
  console.log(`${code}: ${statuses[p.status]} -> ${statuses[after.status]}`)
}

async function qty(code: string, deltaText: string) {
  const delta = Number(deltaText)
  if (!Number.isInteger(delta) || delta === 0) { console.error('qty needs an integer delta, e.g. +5 or -2'); process.exit(1) }
  const { parts } = await shelf()
  const p = parts.find((x) => x.code === code)
  if (!p) { console.error(`no such part: ${code}`); process.exit(2) }
  const after: Part = await call(`/api/parts/${encodeURIComponent(code)}/qty`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ delta, expectedQty: p.qty }),
  })
  console.log(`${code}: qty ${p.qty} -> ${after.qty}`)
}

export {} // a module, so the top-level awaits below are legal

const usage = `usage: shelf [--url URL] <list|show|bom|search|advance|retreat|qty> ...`
switch (cmd) {
  case 'list': await list(); break
  case 'show': if (!a1) { console.error(usage); process.exit(1) } await show(a1); break
  case 'bom': if (!a1) { console.error(usage); process.exit(1) } await bom(a1); break
  case 'search': if (!a1) { console.error(usage); process.exit(1) } await search(a1); break
  case 'advance': if (!a1) { console.error(usage); process.exit(1) } await step(a1, 'advance'); break
  case 'retreat': if (!a1) { console.error(usage); process.exit(1) } await step(a1, 'retreat'); break
  case 'qty': if (!a1 || !a2) { console.error(usage); process.exit(1) } await qty(a1, a2); break
  default: console.error(usage); process.exit(1)
}
