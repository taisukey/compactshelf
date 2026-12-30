// Golden paths in a real browser. Run with: npm run test:ui
// Needs the Playwright chromium browser (npx playwright install chromium).
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'

const PORT = 8917
const base = `http://localhost:${PORT}`
let server, browser, page

before(async () => {
  server = spawn('node', ['server/index.ts'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' })
  for (let i = 0; i < 40; i++) {
    try { const r = await fetch(`${base}/api/parts`); if (r.ok) break } catch {}
    await new Promise((r) => setTimeout(r, 250))
  }
  browser = await chromium.launch()
  page = await browser.newPage({ locale: 'ja-JP' })
  await page.goto(base, { waitUntil: 'networkidle' })
})

after(async () => { await browser?.close(); server?.kill() })

test('the status band tells the story as sentences: names, and which children are missing', async () => {
  const line = await page.locator('[data-testid=story-line]').innerText()
  assert.ok(line.includes('2.4GHzアンテナとセンサー基板が検品中。'), `inspecting sentence: ${line}`)
  assert.ok(line.includes('GWY-100') && line.includes('2.4GHzアンテナと防水ケースが'), `kit sentence: ${line}`)
  assert.ok(line.includes('NOD-500') && line.includes('センサー基板が') && line.includes('揃わず、出庫できません。'), `kit sentence: ${line}`)
})

test('search narrows the shelf', async () => {
  await page.fill('[data-testid=search-input]', 'SEN')
  await page.waitForTimeout(300)
  const n = await page.locator('.row').count()
  assert.ok(n >= 2 && n < 12, `SEN should narrow below 12, got ${n}`)
  await page.fill('[data-testid=search-input]', '')
  await page.waitForTimeout(300)
  assert.equal(await page.locator('.row').count(), 12)
})

test('drawer opens with lineage and the placement link', async () => {
  await page.locator('[data-testid=part-GWY-100]').click()
  await page.waitForSelector('[data-testid=part-card]')
  const text = await page.locator('[data-testid=part-card]').innerText()
  assert.ok(text.includes('MCU-240'), 'lineage child visible in drawer')
  assert.ok(await page.locator('[data-testid=loc-save]').count(), 'placement save link present')
  await page.keyboard.press('Escape')
  // Wait until the drawer is fully gone: it stays in the DOM for its
  // slide-out, and the next test must not meet the leaving element.
  await page.waitForSelector('[data-testid=part-card]', { state: 'detached' })
})

test('browser back closes the drawer instead of leaving the shelf', async () => {
  await page.locator('[data-testid=part-GWY-100]').click()
  await page.waitForSelector('[data-testid=part-card]')
  // The drawer element can appear before the open has settled. Back only
  // closes the drawer once the layer's history entry is actually pushed,
  // which is the same state change that puts the part in the URL — wait
  // for that, not for the element alone. Going back earlier spends the
  // step on leaving the shelf page itself.
  await page.waitForFunction(() => location.search.includes('part=GWY-100'))
  await page.goBack()
  await page.waitForSelector('[data-testid=part-card]', { state: 'detached' })
  assert.equal(await page.locator('[data-testid=part-card]').count(), 0, 'back closed the drawer')
  assert.ok(page.url().startsWith(base), 'still on the shelf page')
  assert.ok(!page.url().includes('part='), 'url no longer names the part')
})

test('advance changes status and writes history', async () => {
  const row = page.locator('.row', { has: page.locator('[data-testid=part-ENC-120]') })
  await row.locator('button.advance').click()
  // The advance is an API round trip before the history entry renders;
  // wait for the entry itself instead of a fixed delay.
  await page.waitForFunction(() => document.querySelector('.side')?.innerText.includes('ENC-120'))
  const hist = await page.locator('.side').innerText()
  assert.ok(hist.includes('ENC-120'), 'history mentions the advanced part')
})

test('elevation shows every rack and a chip opens its drawer', async () => {
  await page.goto(base, { waitUntil: 'networkidle' })
  await page.fill('[data-testid=search-input]', 'SEN')
  await page.waitForTimeout(300)
  await page.click('[data-testid=elevation-open]')
  await page.waitForSelector('[data-testid=elevation]')
  assert.equal(await page.locator('.rack').count(), 10)
  assert.equal(await page.locator('.rack-chip').count(), 12)
  await page.locator('.rack-chip', { hasText: 'ANT-240' }).first().click()
  await page.waitForSelector('[data-testid=part-card]')
  const text = await page.locator('[data-testid=part-card]').innerText()
  assert.ok(text.includes('ANT-240'), 'chip opened the ANT-240 drawer')
  await page.keyboard.press('Escape')
  await page.click('[data-testid=elevation-open]')
  await page.waitForSelector('[data-testid=elevation]')
  await page.keyboard.press('Escape')
  assert.equal(await page.locator('[data-testid=elevation]').count(), 0, 'Escape closes the elevation')
  await page.goto(`${base}/?lang=it`, { waitUntil: 'networkidle' })
  assert.ok((await page.locator('[data-testid=elevation-open]').innerText()).trim().length > 0, 'Italian elevation button has a label')
})

test('language menu closes on an outside click', async () => {
  await page.goto(base, { waitUntil: 'networkidle' })
  await page.click('[data-testid=lang-open]')
  await page.waitForSelector('[data-testid=lang-menu]')
  await page.mouse.click(700, 600)
  await page.waitForTimeout(300)
  assert.equal(await page.locator('[data-testid=lang-menu]').count(), 0)
})

test('checks stay honest while searching', async () => {
  await page.goto(base, { waitUntil: 'networkidle' })
  const rest = await page.locator('[data-testid=checks]').innerText()
  await page.fill('[data-testid=search-input]', 'zzz-no-match')
  await page.waitForTimeout(500)
  assert.equal(await page.locator('[data-testid=checks]').innerText(), rest)
  await page.fill('[data-testid=search-input]', '')
})

test('duplicate import names the duplicated code', async () => {
  await page.goto(base, { waitUntil: 'networkidle' })
  const dup = [{ code: 'GWY-100', name: { ja: 'x', en: 'x', it: 'x' }, status: 0, qty: 1, location: 'A-01', level: 1, bin: 1, height: 'mid', bom: [] }, { code: 'GWY-100', name: { ja: 'y', en: 'y', it: 'y' }, status: 0, qty: 1, location: 'A-01', level: 1, bin: 1, height: 'mid', bom: [] }]
  await page.locator('input[type=file]').first().setInputFiles({ name: 'dup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(dup)) })
  await page.waitForSelector('[data-testid=import-apply]')
  await page.click('[data-testid=import-apply]')
  await page.waitForSelector('[data-testid=error]')
  const err = await page.locator('[data-testid=error]').innerText()
  assert.ok(err.includes('GWY-100'), 'error names the duplicated code')
})

test('an invalid status in the URL falls back to all parts', async () => {
  await page.goto(base + '/?status=abc', { waitUntil: 'networkidle' })
  await page.waitForTimeout(400)
  assert.equal(await page.locator('.row-main').count(), 12)
  assert.ok(!page.url().includes('NaN'), 'URL is not poisoned with NaN')
  await page.goto(base + '/?status=99', { waitUntil: 'networkidle' })
  await page.waitForTimeout(400)
  assert.equal(await page.locator('.row-main').count(), 12)
})

test('corrupt stored settings do not blank the app', async () => {
  await page.goto(base, { waitUntil: 'networkidle' })
  await page.evaluate(() => {
    localStorage.setItem('compactshelf-history', 'not-json{')
    localStorage.setItem('compactshelf-history-prefs', '###')
    localStorage.setItem('compactshelf-account', '{bad')
    localStorage.setItem('compactshelf-appearance', 'xx')
  })
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(400)
  assert.equal(await page.locator('.row-main').count(), 12)
  await page.evaluate(() => {
    for (const k of ['compactshelf-history', 'compactshelf-history-prefs', 'compactshelf-account', 'compactshelf-appearance']) localStorage.removeItem(k)
  })
  await page.reload({ waitUntil: 'networkidle' })
})

test('a part link outside the search filter still opens its drawer', async () => {
  await page.goto(base + '/?q=zzz&part=GWY-100', { waitUntil: 'networkidle' })
  await page.waitForSelector('[data-testid=part-card]')
  const text = await page.locator('[data-testid=part-card]').innerText()
  assert.ok(text.includes('GWY-100'))
  await page.keyboard.press('Escape')
})

test('shelf shortcuts do not leak behind an open drawer', async () => {
  await page.goto(base, { waitUntil: 'networkidle' })
  await page.locator('[data-testid=part-GWY-100]').click()
  await page.waitForSelector('[data-testid=part-card]')
  await page.keyboard.press('1')
  await page.waitForTimeout(300)
  assert.ok(!page.url().includes('status='), 'digit key must not filter behind the drawer')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(200)
})

test('diving back restores the placement draft of the part on screen', async () => {
  await page.goto(base, { waitUntil: 'networkidle' })
  await page.locator('[data-testid=part-GWY-100]').click()
  await page.waitForSelector('[data-testid=part-card]')
  const draft = () => page.evaluate(() => [...document.querySelectorAll('[data-testid=part-card] .loc-edit select')].map((s) => s.value))
  const before = await draft()
  await page.locator('[data-testid=part-card] button', { hasText: 'MCU-240' }).first().click()
  await page.waitForSelector('[data-testid=crumbs]')
  await page.locator('[data-testid=dive-back]').click()
  await page.waitForTimeout(400)
  assert.deepEqual(await draft(), before)
  await page.keyboard.press('Escape')
})

test('table view keeps the page width on a phone', async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'ja-JP' })
  const p2 = await ctx.newPage()
  await p2.goto(base, { waitUntil: 'networkidle' })
  await p2.click('[data-testid=view-table]')
  await p2.waitForTimeout(400)
  const overflow = await p2.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  assert.ok(overflow <= 1, `the page must not overflow on a phone, got +${overflow}px`)
  assert.equal(await p2.locator('tbody tr').count(), 12)
  await ctx.close()
})

test('export selected downloads the checked parts as JSON', async () => {
  // Pin the language: an earlier test leaves the shelf in Italian, and
  // this test finds the export button by its Japanese label.
  await page.goto(base + '/?lang=ja', { waitUntil: 'networkidle' })
  await page.click('[data-testid=view-table]')
  await page.waitForTimeout(300)
  await page.locator('tbody input[type=checkbox]').nth(0).check()
  await page.locator('tbody input[type=checkbox]').nth(2).check()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('[data-testid=bulk] button', { hasText: '書き出す' }).first().click(),
  ])
  const path = await download.path()
  const rows = JSON.parse(readFileSync(path, 'utf8'))
  assert.deepEqual(rows.map((r) => r.code), ['ANT-240', 'ENC-120'])
  // The selection is shelf-wide: filtering the view must not drop a
  // checked part from the export.
  await page.fill('[data-testid=search-input]', 'zzz-no-match')
  await page.waitForTimeout(400)
  const [download2] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('[data-testid=bulk] button', { hasText: '書き出す' }).first().click(),
  ])
  const rows2 = JSON.parse(readFileSync(await download2.path(), 'utf8'))
  assert.deepEqual(rows2.map((r) => r.code), ['ANT-240', 'ENC-120'])
  await page.fill('[data-testid=search-input]', '')
  await page.click('[data-testid=view-cards]')
})

test('drawer width follows the grip drag, persists, and resets on double-click', async () => {
  await page.goto(base, { waitUntil: 'networkidle' })
  await page.locator('.row-main').first().click()
  await page.waitForSelector('[data-testid=part-card]')
  await page.waitForTimeout(500) // let the slide-in finish before measuring the grip
  const w0 = (await page.locator('[data-testid=part-card]').boundingBox()).width
  const grip = await page.locator('[data-testid=drawer-grip]').boundingBox()
  await page.mouse.move(grip.x + 5, 400)
  await page.mouse.down()
  await page.mouse.move(700, 400, { steps: 10 })
  await page.mouse.up()
  await page.waitForTimeout(300)
  const w1 = (await page.locator('[data-testid=part-card]').boundingBox()).width
  assert.ok(w1 > w0 + 100, `drawer widened ${w0} -> ${w1}`)
  await page.keyboard.press('Escape')
  await page.locator('.row-main').first().click()
  await page.waitForSelector('[data-testid=part-card]')
  await page.waitForTimeout(500)
  const w2 = (await page.locator('[data-testid=part-card]').boundingBox()).width
  assert.ok(Math.abs(w2 - w1) < 3, 'width persisted across reopen')
  const grip2 = await page.locator('[data-testid=drawer-grip]').boundingBox()
  await page.mouse.dblclick(grip2.x + 5, 400)
  await page.waitForTimeout(300)
  const w3 = (await page.locator('[data-testid=part-card]').boundingBox()).width
  assert.ok(Math.abs(w3 - w0) < 3, 'double-click reset the width')
  await page.keyboard.press('Escape')
})

test('history re-renders in the display language, legacy entries stay as written', async () => {
  await page.goto(base, { waitUntil: 'networkidle' })
  await page.evaluate(() => localStorage.setItem('compactshelf-history', JSON.stringify([{ at: new Date().toISOString(), text: '昔の日本語の記録' }])))
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(400)
  await page.locator('[data-testid=part-GWY-100]').click()
  await page.waitForSelector('[data-testid=part-card]')
  await page.waitForTimeout(500)
  await page.locator('[data-testid=part-card] button', { hasText: '状態を次へ進める' }).click()
  await page.waitForTimeout(500)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(300)
  let side = await page.locator('.side').innerText()
  assert.ok(side.includes('になりました'), 'japanese entry while in japanese')
  await page.click('[data-testid=lang-open]')
  await page.locator('[data-testid=lang-menu] button', { hasText: 'English' }).click()
  await page.waitForTimeout(400)
  side = await page.locator('.side').innerText()
  assert.ok(side.includes('is now'), 'same entry renders in english after the switch')
  assert.ok(side.includes('昔の日本語の記録'), 'legacy text entry is shown as written')
  await page.click('[data-testid=lang-open]')
  await page.locator('[data-testid=lang-menu] button', { hasText: '日本語' }).click()
  await page.waitForTimeout(300)
  await page.evaluate(async () => { await fetch('/api/reset', { method: 'POST' }) })
})

test('rack photos load in the elevation view', async () => {
  await page.goto(base, { waitUntil: 'networkidle' })
  await page.click('[data-testid=elevation-open]')
  await page.waitForSelector('.rack')
  await page.waitForTimeout(600)
  const broken = await page.evaluate(() => [...document.querySelectorAll('.rack-head img')].filter((i) => !(i.complete && i.naturalWidth > 0)).length)
  assert.equal(broken, 0, 'every rack photo decoded')
  await page.keyboard.press('Escape')
})

test('a parent imported without its children becomes a clean orphan', async () => {
  await page.goto(base, { waitUntil: 'networkidle' })
  await page.evaluate(async () => {
    await fetch('/api/import', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ parts: [
      { code: 'GWY-100', name: 'IoTゲートウェイ（組み立て品）', nameEn: 'IoT gateway (assembly)', nameIt: 'Gateway IoT (assemblato)', status: 2, location: 'A-01', level: 2, bin: 1, height: 'mid', qty: 6, note: '' },
      { code: 'SOLO-1', name: '単独センサー', nameEn: 'Solo sensor', nameIt: 'Sensore singolo', status: 0, location: 'F-01', level: 1, bin: 1, height: 'low', qty: 3, note: '' },
    ] }) })
  })
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(400)
  assert.equal(await page.locator('.row').count(), 2)
  await page.click('[data-testid=lineage-map-open]')
  await page.waitForTimeout(400)
  const mapText = await page.locator('[data-testid=lineage-map]').innerText()
  assert.ok(mapText.includes('GWY-100'), 'orphan parent is listed in the map')
  await page.keyboard.press('Escape')
  await page.evaluate(async () => { await fetch('/api/reset', { method: 'POST' }) })
  await page.reload({ waitUntil: 'networkidle' })
})

test('tab focus stays inside the lineage map and the elevation', async () => {
  await page.goto(base, { waitUntil: 'networkidle' })
  await page.click('[data-testid=lineage-map-open]')
  await page.waitForTimeout(400)
  for (let i = 0; i < 40; i++) await page.keyboard.press('Tab')
  assert.ok(await page.evaluate(() => document.querySelector('[data-testid=lineage-map]').contains(document.activeElement)), 'lineage trap')
  await page.keyboard.press('Escape')
  await page.click('[data-testid=elevation-open]')
  await page.waitForTimeout(400)
  for (let i = 0; i < 40; i++) await page.keyboard.press('Tab')
  assert.ok(await page.evaluate(() => document.querySelector('[data-testid=elevation]').contains(document.activeElement)), 'elevation trap')
  await page.keyboard.press('Escape')
})

test('the table carries lineage: kit counts and a parent jump', async () => {
  await page.goto(base, { waitUntil: 'networkidle' })
  await page.click('[data-testid=view-table]')
  await page.waitForTimeout(400)
  assert.equal(await page.locator('.db-table .rel-sub').count(), 12)
  const gwyRow = await page.evaluate(() => { const r = [...document.querySelectorAll('.db-table tbody tr')].find(tr => tr.querySelector('td:nth-child(2)')?.innerText.startsWith('GWY-100')); return r.innerText })
  assert.ok(gwyRow.includes('子部品'), 'parent row shows its children')
  await page.click('[data-testid=table-parent-MCU-240]')
  await page.waitForTimeout(500)
  assert.ok((await page.locator('[data-testid=part-card]').innerText()).includes('GWY-100'), 'jump opens the parent')
  await page.keyboard.press('Escape')
  await page.click('[data-testid=view-cards]')
})
