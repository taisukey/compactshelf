// CI smoke helper: an /api/parts payload must carry exactly the sample
// shelf defined in server/data.ts. The expected count comes from the
// data itself, so adding a sample part never breaks the smoke.
import { readFileSync } from 'node:fs'
import { parts } from '../server/data.ts'

const file = process.argv[2]
if (!file) throw new Error('usage: node scripts/check-parts.mjs <payload.json>')
const d = JSON.parse(readFileSync(file, 'utf8'))
if (!Array.isArray(d.parts)) throw new Error('payload has no parts array')
if (d.parts.length !== parts.length) {
  throw new Error(`expected ${parts.length} sample parts, got ${d.parts.length}`)
}
console.log(`smoke ok: ${d.parts.length} parts`)
