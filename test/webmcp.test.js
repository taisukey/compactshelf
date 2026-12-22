// WebMCP, verified against a stubbed document.modelContext: no
// shipping browser is needed to prove the page registers its tools
// and that a tool reads the shelf. Run with: npm run test:ui
// Needs a fresh `npm run build` first (the local server serves
// dist/) and the Playwright chromium browser.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { chromium } from 'playwright'

const PORT = 8919
const base = `http://localhost:${PORT}`
let server, browser

before(async () => {
  server = spawn('node', ['server/index.ts'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' })
  for (let i = 0; i < 40; i++) {
    try { const r = await fetch(`${base}/api/parts`); if (r.ok) break } catch {}
    await new Promise((r) => setTimeout(r, 250))
  }
  browser = await chromium.launch()
})

after(async () => { await browser?.close(); server?.kill() })

// A page whose browser "supports" WebMCP: the stub is installed
// before any page script runs, and keeps what the page registers.
async function stubbedPage() {
  const page = await browser.newPage()
  await page.addInitScript(() => {
    const tools = {}
    Object.defineProperty(document, 'modelContext', {
      configurable: true,
      value: { registerTool: async (tool) => { tools[tool.name] = tool } },
    })
    window.__webmcpTools = tools
  })
  await page.goto(base, { waitUntil: 'networkidle' })
  await page.waitForFunction(() => Object.keys(window.__webmcpTools).length === 4)
  return page
}

test('registers the same four read tools as the MCP server', async () => {
  const page = await stubbedPage()
  const names = await page.evaluate(() => Object.keys(window.__webmcpTools).sort())
  assert.deepEqual(names, ['get_bom', 'get_part', 'list_parts', 'search_parts'])
  await page.close()
})

test('get_part executes against the live shelf and returns the row', async () => {
  const page = await stubbedPage()
  const part = await page.evaluate(() => window.__webmcpTools.get_part.execute({ code: 'GWY-100' }))
  assert.equal(part.code, 'GWY-100')
  assert.equal(typeof part.qty, 'number')
  assert.ok(part.statusLabel, 'the row carries its status label, like the API view')
  await assert.rejects(
    page.evaluate(() => window.__webmcpTools.get_part.execute({ code: 'NOPE-000' })),
    /not found: NOPE-000/,
  )
  await page.close()
})

test('list_parts returns the whole shelf, search_parts narrows it', async () => {
  const page = await stubbedPage()
  const counts = await page.evaluate(async () => {
    const all = await window.__webmcpTools.list_parts.execute({})
    const hits = await window.__webmcpTools.search_parts.execute({ q: 'SEN' })
    return { all: all.length, hits: hits.length, codes: hits.map((p) => p.code) }
  })
  assert.equal(counts.all, 12)
  assert.ok(counts.hits >= 2 && counts.hits < 12, `SEN should narrow below 12, got ${counts.hits}`)
  // The shared predicate matches names too ("sensor"), so a hit's
  // code need not start with SEN — NOD-500 and PCB-500 are honest
  // hits. What must hold is that the SEN parts are among them.
  assert.ok(counts.codes.includes('SEN-CO2') && counts.codes.includes('SEN-TH1'), `SEN parts are among the hits: ${counts.codes}`)
  await page.close()
})

test('without modelContext the page is simply the shelf, unchanged', async () => {
  const page = await browser.newPage()
  await page.goto(base, { waitUntil: 'networkidle' })
  assert.equal(await page.evaluate(() => document.modelContext), undefined)
  assert.equal(await page.locator('.row').count(), 12)
  await page.close()
})
