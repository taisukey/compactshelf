<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch, nextTick, type Ref } from 'vue'
import { toCsv, parseCsv, toXlsx, parseXlsx, download } from './io.ts'
import { toKeifu, lineageOf } from './keifu.ts'
import type { Part, BomView, Edge } from './types.ts'

const query = ref('')
const statuses = ref<string[]>([])
const demoMode = ref(false)
const parts = ref<Part[]>([])
const selected = ref<Part | null>(null)
const drawerW = ref(Number(localStorage.getItem('compactshelf-drawer-w')) || 420)
function startDrawerResize(e: PointerEvent) {
  e.preventDefault()
  const move = (ev: PointerEvent) => { drawerW.value = Math.min(760, Math.max(300, window.innerWidth - ev.clientX)) }
  const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); localStorage.setItem('compactshelf-drawer-w', String(Math.round(drawerW.value))) }
  window.addEventListener('pointermove', move); window.addEventListener('pointerup', up)
}
function resetDrawerW() { drawerW.value = 420; localStorage.removeItem('compactshelf-drawer-w') } // part card currently open
const bomView = ref<BomView | null>(null)
const edges = ref<Edge[]>([])
const diveStack = ref<string[]>([]) // codes of the parts dived through
const message = ref('')
const statusFilter: Ref<string | number | null> = ref(null)
const justAdvanced = ref('') // Partline-style sidebar filter
const error = ref('')
// First visit follows the browser language; a chosen language is remembered.
type Lang = 'ja' | 'en' | 'it'
const savedLang = localStorage.getItem('compactshelf-lang')
const lang = ref<Lang>(
  savedLang === 'ja' || savedLang === 'en' || savedLang === 'it'
    ? savedLang
    : navigator.language?.toLowerCase().startsWith('ja')
      ? 'ja'
      : navigator.language?.toLowerCase().startsWith('it')
        ? 'it'
        : 'en',
)

const STRINGS = {
  ja: {
    title: 'compactshelf — 部品の小さな棚',
    showing: (n: number, counts: string) => `いま ${n}件を表示しています（${counts}）`,
    count: (label: string, n: number) => `${label} ${n}件`,
    reset: '見本を最初に戻す',
    resetDone: '見本を最初の状態に戻しました', resetSure: '本当に戻しますか？もう一度押すと戻ります', clearHist: '履歴を消す', clearSure: '本当に消しますか？', histCleared: '操作履歴を消しました',
    searchHint: '例：SEN、センサー',
    shelf: '棚', statusH: '状態', relChild: '子部品', relParent: '親', relH: '関係', mapOpen: '系譜マップ', kitOk: '（揃っています）', kitWait: '（あと', kitUnit: 'つ）', mapTitle: '系譜マップ（全体）', elevOpen: '棚の立面図', elevTitle: '棚の立面図', dropHere: '離すと読み込みます（JSON / CSV / XLSX）', mapOrphan: 'つながっていない部品',
    stock: '在庫',
    advance: '次へ進める',
    empty: '見つかりませんでした。言葉を変えてみてください。',
    noPhoto: '写真はまだありません',
    status: '状態',
    place: '置き場所',
    note: 'メモ',
    cardAdvance: '状態を次へ進める', cardRetreat: '1つ戻す', retreated:(name: string, st: string)=>`${name} を「${st}」へ戻しました`,
    children: '子部品を見る',
    close: '閉じる',
    bomTitle: (code: string) => `${code} の子部品（1段目）`,
    noChildren: '子部品はありません。',
    became: (code: string, label: string) => `${code} は「${label}」になりました`,
    loadFailed: '読み込みに失敗しました。少し待って、もう一度お試しください。',
    footer: '部品は全て見本・架空です。', footManual: 'マニュアル', footContrib: '貢献の手引き', footSupport: 'サポート', footLicense: 'MIT ライセンス',
    statuses: ['受入待ち', '検品中', '棚入れ済み', '出庫可'],
    all: 'すべて',
    stopped: '止まっているもの',
    ready: '出せるもの',
    tiles: ['部品を探す', '子部品を見る', '見本を最初に戻す'],
    bandOk: (stopped: number, ready: number) => `止まっているもの ${stopped}件、出せるもの ${ready}件です。`,
    introA: 'Studio Tico の部品棚の仕事見本です。データは全て架空のものです。まず', introB: 'のカードを開いてみてください。',
    storyInsp: (names: string[], more: number) => more > 0 ? `${names.join('と')}、ほか${more}件が検品中。` : `${names.join('と')}が検品中。`,
    storyKitHead: (name: string, code: string, missing: string[], moreMissing: number) => `${name} ${code} は${missing.join('と')}${moreMissing > 0 ? `、ほか${moreMissing}つ` : ''}が`,
    storyKitTail: (moreParents: number, _total: number) => moreParents > 0 ? `揃わず、出庫できません。ほか${moreParents}件の親も揃っていません。` : '揃わず、出庫できません。', storyClauseSep: '、',
    exportLabel: '書き出し', importLabel: '読み込み', importFile: 'ファイルを選ぶ', importOff: '公開デモでは止めています。手元のコピーでお試しください。', demoOff: '公開デモでは止めています', account: 'ローカル設定',
    imported: (n: number) => `${n}件を読み込みました`, importFailed: '読み込みに失敗しました。ファイルの形を確認してください。', importDup: (c: string) => `コードが重複しています：${c}。直してから読み込んでください。`, importBad: (c: string) => `${c} の値が正しくありません。直してから読み込んでください。`,
    name: '名前', email: 'メール', language: '言語', save: '保存', saved: '保存しました',
    accountNote: '見本のため、保存はこのブラウザの中だけです。パスワードやログインはありません。', history:'操作履歴', more:(n: number)=>`もっと見る（あと${n}件）`, less:'閉じる', appearance:'外観', tone:'色調', toneTico:'墨', toneNavy:'紺', toneMoss:'苔', radius:'角丸', rSharp:'角ばる', rStd:'標準', rRound:'丸い', histKeep:'履歴を残す件数', histShow:'最初に見せる件数', cards:'カード', table:'表', check:'点検', selected:(n: number)=>`${n}件を選択中`, bulkAdvance:'まとめて次へ進める', exportSel:'選択を書き出す', noIssue:'欠け・重複・在庫ゼロはありません', orphan:'親なし', emptyBom:'子なし', dup:'重複', zero:'在庫ゼロ', colCode:'コード', colName:'名前', colStatus:'状態', colShelf:'棚', colQty:'在庫', toDark:'暗くする', toLight:'明るくする', diff:(a: number, c: number, r: number)=>`追加 ${a}件・変更 ${c}件・削除 ${r}件。この内容で入れ替えますか？`, apply:'入れ替える', cancel:'やめる', lineage:'系譜', parent:'親', childrenShort:'子', back:'戻る', level:'段', bin:'区画', height:'高さ', hLow:'低', hMid:'中', hHigh:'高', saveLoc:'置き場所を保存', locSaved:(c: string)=>`${c} の置き場所を変えました`,
  },
  en: {
    title: 'compactshelf — a small shelf for parts',
    showing: (n: number, counts: string) => `Showing ${n} parts (${counts})`,
    count: (label: string, n: number) => `${label} ${n}`,
    reset: 'Reset the sample',
    resetDone: 'The sample is back to its first state', resetSure: 'Sure? Press again to reset', clearHist: 'Clear history', clearSure: 'Sure? Press again', histCleared: 'History cleared',
    searchHint: 'e.g. SEN, sensor',
    shelf: 'Shelf', statusH: 'Status', relChild: 'Children', relParent: 'Parent', relH: 'Related', mapOpen: 'Lineage map', kitOk: ' (ready)', kitWait: ' (', kitUnit: ' left)', mapTitle: 'Lineage map (all)', elevOpen: 'Rack elevation', elevTitle: 'Rack elevation', dropHere: 'Drop to import (JSON / CSV / XLSX)', mapOrphan: 'Not connected to anything',
    stock: 'Stock',
    advance: 'Move on',
    empty: 'Nothing found. Try different words.',
    noPhoto: 'No photo yet',
    status: 'Status',
    place: 'Location',
    note: 'Note',
    cardAdvance: 'Move the status on', cardRetreat: 'Step back', retreated:(name: string, st: string)=>`${name} back to ${st}`,
    children: 'See child parts',
    close: 'Close',
    bomTitle: (code: string) => `Child parts of ${code} (one level)`,
    noChildren: 'No child parts.',
    became: (code: string, label: string) => `${code} is now "${label}"`,
    loadFailed: 'Loading failed. Wait a moment and try again.',
    footer: 'A work sample. All parts are fictional.', footManual: 'Manual', footContrib: 'Contributing', footSupport: 'Support', footLicense: 'MIT License',
    statuses: ['Awaiting receipt', 'Inspecting', 'Shelved', 'Ready to ship'],
    all: 'All',
    stopped: 'Waiting',
    ready: 'Ready',
    tiles: ['Search parts', 'See child parts', 'Reset the sample'],
    bandOk: (stopped: number, ready: number) => `${stopped} waiting, ${ready} ready to ship.`,
    introA: 'A work sample from Studio Tico — a small parts shelf, with fictional data. Try the', introB: 'card first.',
    storyInsp: (names: string[], more: number) => more > 0 ? `${names.join(' and ')}, and ${more} more, are in inspection.` : names.length > 1 ? `${names.join(' and ')} are in inspection.` : `${names[0]} is in inspection.`,
    storyKitHead: (name: string, code: string, missing: string[], moreMissing: number) => `${name} ${code} is missing ${missing.join(' and ')}${moreMissing > 0 ? ` and ${moreMissing} more` : ''}`,
    storyKitTail: (moreParents: number, total: number) => moreParents > 0 ? `, so they cannot ship yet. ${moreParents} more kits are also incomplete.` : total > 1 ? ', so they cannot ship yet.' : ', so it cannot ship yet.', storyClauseSep: '; ',
    exportLabel: 'Export', importLabel: 'Import', importFile: 'Choose file', importOff: 'Off on the public demo — try it in a local copy.', demoOff: 'Off on the public demo', account: 'Local settings',
    imported: (n: number) => `Imported ${n} parts`, importFailed: 'Import failed. Check the file shape.', importDup: (c: string) => `Duplicate code: ${c}. Fix it and import again.`, importBad: (c: string) => `A value in ${c} is not valid. Fix it and import again.`,
    name: 'Name', email: 'Email', language: 'Language', save: 'Save', saved: 'Saved',
    accountNote: 'Sample only: saved in this browser. No password, no login.', history:'History', more:(n: number)=>`Show ${n} more`, less:'Show less', appearance:'Appearance', tone:'Tone', toneTico:'Ink', toneNavy:'Navy', toneMoss:'Moss', radius:'Corners', rSharp:'Sharp', rStd:'Standard', rRound:'Round', histKeep:'History kept', histShow:'History shown first', cards:'Cards', table:'Table', check:'Checks', selected:(n: number)=>`${n} selected`, bulkAdvance:'Advance selected', exportSel:'Export selected', noIssue:'No orphans, duplicates or zero stock', orphan:'no parent', emptyBom:'no children', dup:'duplicate', zero:'zero stock', colCode:'Code', colName:'Name', colStatus:'Status', colShelf:'Shelf', colQty:'Qty', toDark:'Dark', toLight:'Light', diff:(a: number, c: number, r: number)=>`${a} added, ${c} changed, ${r} removed. Replace the shelf?`, apply:'Replace', cancel:'Cancel', lineage:'Lineage', parent:'Parent', childrenShort:'Children', back:'Back', level:'Level', bin:'Bin', height:'Height', hLow:'Low', hMid:'Mid', hHigh:'High', saveLoc:'Save placement', locSaved:(c: string)=>`Moved ${c}`,
  },
  it: {
    title: 'compactshelf — un piccolo scaffale per ricambi',
    showing: (n: number, counts: string) => `${n} ricambi (${counts})`,
    count: (label: string, n: number) => `${label} ${n}`,
    reset: "Ripristina l'esempio",
    resetDone: "L'esempio è tornato allo stato iniziale", resetSure: "Sicuro? Premi ancora per ripristinare", clearHist: "Cancella cronologia", clearSure: "Sicuro? Premi ancora", histCleared: "Cronologia cancellata",
    searchHint: 'es. SEN, sensore',
    shelf: 'Scaffale', statusH: 'Stato', relChild: 'Figli', relParent: 'Genitore', relH: 'Relazioni', mapOpen: 'Mappa', kitOk: ' (pronti)', kitWait: ' (', kitUnit: ' mancanti)', mapTitle: 'Mappa delle genealogie', elevOpen: 'Prospetto degli scaffali', elevTitle: 'Prospetto degli scaffali', dropHere: 'Rilascia per importare (JSON / CSV / XLSX)', mapOrphan: 'Ricambi senza collegamenti',
    stock: 'Giacenza',
    advance: 'Avanza',
    empty: 'Nessun ricambio trovato. Prova altre parole.',
    noPhoto: 'Nessuna foto',
    status: 'Stato',
    place: 'Posizione',
    note: 'Nota',
    cardAdvance: 'Fai avanzare lo stato', cardRetreat: 'Indietro di uno', retreated:(name: string, st: string)=>`${name} riportato a ${st}`,
    children: 'Vedi ricambi figli',
    close: 'Chiudi',
    bomTitle: (code: string) => `Ricambi figli di ${code} (un livello)`,
    noChildren: 'Nessun ricambio figlio.',
    became: (code: string, label: string) => `${code} è ora "${label}"`,
    loadFailed: 'Caricamento non riuscito. Attendi e riprova.',
    footer: 'Un esempio di lavoro. Tutti i ricambi sono fittizi.', footManual: 'Manuale', footContrib: 'Contribuire', footSupport: 'Supporto', footLicense: 'Licenza MIT',
    statuses: ['In attesa', 'In verifica', 'A scaffale', 'Pronto'],
    all: 'Tutti',
    stopped: 'In attesa',
    ready: 'Pronti',
    tiles: ['Cerca ricambi', 'Vedi ricambi figli', "Ripristina l'esempio"],
    bandOk: (stopped: number, ready: number) => `${stopped} in attesa, ${ready} pronti.`,
    introA: 'Un esempio di lavoro di Studio Tico: un piccolo scaffale per ricambi, con dati inventati. Prova la scheda', introB: '.',
    storyInsp: (names: string[], more: number) => more > 0 ? `${names.join(' e ')}, e altri ${more}, sono in verifica.` : `${names.join(' e ')} ${names.length > 1 ? 'sono' : 'è'} in verifica.`,
    storyKitHead: (name: string, code: string, missing: string[], moreMissing: number) => `a ${name} ${code} ${missing.length > 1 || moreMissing > 0 ? 'mancano' : 'manca'} ${missing.join(' e ')}${moreMissing > 0 ? ` e altri ${moreMissing}` : ''}`,
    storyKitTail: (moreParents: number, total: number) => moreParents > 0 ? `, quindi non possono partire. Altri ${moreParents} kit sono incompleti.` : total > 1 ? ', quindi non possono partire.' : ', quindi non può partire.', storyClauseSep: '; ',
    exportLabel: 'Esporta', importLabel: 'Importa', importFile: 'Scegli file', importOff: 'Disattivata nella demo pubblica: provala in una copia locale.', demoOff: 'Disattivata nella demo pubblica', account: 'Impostazioni locali',
    imported: (n: number) => `Importati ${n} ricambi`, importFailed: 'Importazione non riuscita. Controlla il file.', importDup: (c: string) => `Codice duplicato: ${c}. Correggilo e riprova.`, importBad: (c: string) => `Un valore in ${c} non è valido. Correggilo e riprova.`,
    name: 'Nome', email: 'Email', language: 'Lingua', save: 'Salva', saved: 'Salvato',
    accountNote: 'Solo esempio: salvato in questo browser. Nessuna password, nessun login.', history:'Cronologia', more:(n: number)=>`Mostra altri ${n}`, less:'Chiudi', appearance:'Aspetto', tone:'Tono', toneTico:'Inchiostro', toneNavy:'Blu', toneMoss:'Muschio', radius:'Angoli', rSharp:'Netti', rStd:'Standard', rRound:'Arrotondati', histKeep:'Cronologia conservata', histShow:'Cronologia mostrata', cards:'Schede', table:'Tabella', check:'Controlli', selected:(n: number)=>`${n} selezionati`, bulkAdvance:'Avanza selezionati', exportSel:'Esporta selezionati', noIssue:'Nessun orfano, duplicato o stock zero', orphan:'senza genitore', emptyBom:'senza figli', dup:'duplicato', zero:'stock zero', colCode:'Codice', colName:'Nome', colStatus:'Stato', colShelf:'Scaffale', colQty:'Qtà', toDark:'Scuro', toLight:'Chiaro', diff:(a: number, c: number, r: number)=>`${a} aggiunti, ${c} modificati, ${r} rimossi. Sostituire?`, apply:'Sostituisci', cancel:'Annulla', lineage:'Genealogia', parent:'Genitore', childrenShort:'Figli', back:'Indietro', level:'Ripiano', bin:'Scomparto', height:'Altezza', hLow:'Bassa', hMid:'Media', hHigh:'Alta', saveLoc:'Salva posizione', locSaved:(c: string)=>`Posizione di ${c} aggiornata`,
  },
}
const t = computed(() => STRINGS[lang.value])
const statusLabel = (part: Part) => t.value.statuses[part.status]
async function diveBack() {
  const prev = diveStack.value[diveStack.value.length - 1]
  diveStack.value = diveStack.value.slice(0, -1)
  if (prev) {
    const part = await api<Part>(`/api/parts/${prev}`)
    selected.value = part
    // The placement editor drafts from locDraft: it must follow the
    // part on screen, or saving would move the wrong placement.
    locDraft.value = { level: part.level || 1, bin: part.bin || 1, height: part.height || 'mid' }
    bomView.value = null
  }
}
const fullLoc = (p: Part) => `${p.location}-${p.level}-${p.bin}`
const heightLabel = (p: Part) => (p.height === 'low' ? t.value.hLow : p.height === 'high' ? t.value.hHigh : t.value.hMid)
const locDraft = ref({ level: 1, bin: 1, height: 'mid' })
async function saveLoc() {
  const sel = selected.value
  if (!sel) return
  const code = sel.code
  selected.value = await api<Part>(`/api/parts/${code}/location`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(locDraft.value) })
  await load(); logHistory({ kind: 'loc', code }); message.value = t.value.locSaved(code)
}
function childInfo(code: string) {
  const p = parts.value.find((x) => x.code === code)
  return p ? `${partName(p)}（${t.value.shelf} ${fullLoc(p)}、${statusLabel(p)}）` : ''
}
const lineage = computed(() => selected.value ? lineageOf(selected.value.code, edges.value) : { parents: [], children: [] })
const relOf = (code: string) => lineageOf(code, edges.value)
const dragOver = ref(false)
let dragDepth = 0
function onDragEnter(e: DragEvent) { if (e.dataTransfer?.types?.includes('Files')) { dragDepth++; dragOver.value = true } }
function onDragLeave() { dragDepth--; if (dragDepth <= 0) { dragDepth = 0; dragOver.value = false } }
function onDrop(e: DragEvent) { dragDepth = 0; dragOver.value = false; const f = e.dataTransfer?.files?.[0]; if (f) takeImportFile(f) }
const mapOpen = ref(false)
const elevOpen = ref(false)
const racks = computed(() => { const by = new Map<string, Part[]>(); for (const p of (allParts.value.length ? allParts.value : parts.value)) { if (!by.has(p.location)) by.set(p.location, []); by.get(p.location)!.push(p) } return [...by.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([loc, ps]) => { const maxBin = Math.max(...ps.map((x) => x.bin || 1)); const levels = [...new Set(ps.map((x) => x.level || 1))].sort((a: number, b: number) => b - a); return { loc, zone: loc.split('-')[0], levels: levels.map((lv) => ({ lv, cells: Array.from({ length: maxBin }, (_, i) => ps.filter((x) => (x.level || 1) === lv && (x.bin || 1) === i + 1)) })) } }) })
const allParts = ref<Part[]>([])
async function openMap() {
  try { allParts.value = (await api<{ parts: Part[] }>('/api/parts?q=')).parts; edges.value = (await api<{ edges: Edge[] }>('/api/relations')).edges } catch { allParts.value = parts.value }
  mapOpen.value = true
}
async function openElevation() {
  try { allParts.value = (await api<{ parts: Part[] }>('/api/parts?q=')).parts } catch { allParts.value = parts.value }
  elevOpen.value = true
}
const partByCode = (code: string) => (allParts.value.length ? allParts.value : parts.value).find((p) => p.code === code) || parts.value.find((p) => p.code === code)
const kitState = (part: Part) => {
  const kids = relOf(part.code).children
  if (!kids.length) return null
  const missing = kids.map((e) => partByCode(e.child)).filter((k): k is Part => !!k && k.status < 2)
  const left = kids.filter((e) => { const k = partByCode(e.child); return !k || k.status < 2 }).length
  return { total: kids.length, left, missing }
}
const mapTrees = computed(() => {
  const pool = allParts.value.length ? allParts.value : parts.value
  const roots = pool.filter((p) => relOf(p.code).children.length && !relOf(p.code).parents.length)
  return roots.map((r) => ({ root: r, kids: relOf(r.code).children.map((e) => ({ edge: e, part: partByCode(e.child) })).filter((x): x is { edge: Edge; part: Part } => !!x.part) }))
})

const chartTrees = computed(() => {
  let yOff = 0
  return mapTrees.value.map((tree) => {
    const rowH = 56, rootW = 218, kidX = 356, kidW = 262
    const h = Math.max(tree.kids.length * rowH, rowH)
    const root = { part: tree.root, x: 0, y: yOff + h / 2 - 23, w: rootW, h: 46, cy: yOff + h / 2 }
    const kids = tree.kids.map((k, i) => ({ ...k, x: kidX, y: yOff + i * rowH + 5, w: kidW, h: 46, cy: yOff + i * rowH + 28 }))
    const paths = kids.map((k) => `M ${rootW} ${root.cy} H 288 V ${k.cy} H ${kidX}`)
    const treeBox = { y: yOff, h }
    yOff += h + 34
    return { root, kids, paths, box: treeBox }
  })
})
const chartH = computed(() => { const t = chartTrees.value; return t.length ? t[t.length - 1].box.y + t[t.length - 1].box.h + 6 : 10 })
const mapOrphans = computed(() => {
  const pool = allParts.value.length ? allParts.value : parts.value
  return pool.filter((p) => !relOf(p.code).children.length && !relOf(p.code).parents.length)
})
const chartName = (part: Part, max: number) => {
  const name = partName(part).replace(/\s*[（(][^）)]*[）)]\s*$/, '')
  return name.length > max ? name.slice(0, max - 1) + '…' : name
}
const nodeFill = (st: number) => ['#c96a5e', '#d99a3d', '#7d9b76', '#4a7a96'][st] || '#999'

const partName = (part: Part) => (lang.value === 'en' ? part.nameEn : lang.value === 'it' ? part.nameIt || part.nameEn : part.name)
const partNote = (part: Part) => (lang.value === 'en' ? part.noteEn : lang.value === 'it' ? part.noteIt || part.noteEn : part.note)

const langName = computed(() => LANGS.find((l) => l.code === lang.value)?.name || '')

function applyLang() {
  document.documentElement.lang = lang.value
  document.title = t.value.title
}

function setLang(next: Lang) {
  lang.value = next
  localStorage.setItem('compactshelf-lang', next)
  applyLang()
  message.value = ''
  error.value = ''
}

// Every call goes through here so a failure is shown, not swallowed.
// The caller names the shape it expects back; the API's shapes are
// the ones in types.ts (and data.ts on the server side).
async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(path, options)
  if (!res.ok) {
    const err = new Error(`${path} -> ${res.status}`) as Error & { serverError?: string; code?: string }
    try { const body = await res.json(); err.serverError = body.error; err.code = body.code } catch { /* no detail */ }
    throw err
  }
  return res.json()
}

function fail() {
  error.value = t.value.loadFailed
}

let loadSeq = 0
async function load() {
  const seq = ++loadSeq
  try {
    const data = await api<{ statuses: string[]; parts: Part[]; demoMode?: boolean }>(`/api/parts?q=${encodeURIComponent(query.value)}`)
    demoMode.value = !!data.demoMode
    if (seq !== loadSeq) return // a newer search already answered
    statuses.value = data.statuses
    parts.value = data.parts
    try { edges.value = (await api<{ edges: Edge[] }>('/api/relations')).edges } catch { edges.value = [] }
    try { allParts.value = (await api<{ parts: Part[] }>('/api/parts?q=')).parts } catch { /* keep the last full list */ }
    error.value = ''
  } catch {
    if (seq === loadSeq) fail()
  }
}

// Jump links name a code, not a part object: look it up first. A code
// whose part has left the shelf lands on the same load-failed message
// the old direct call produced through its catch.
function openByCode(code: string) {
  const p = partByCode(code)
  if (p) openCard(p)
  else fail()
}

async function openCard(part: Pick<Part, 'code'>, dive = false) {
  try {
    if (dive && selected.value && selected.value.code !== part.code) diveStack.value = [...diveStack.value, selected.value.code]
    if (!dive) diveStack.value = []
    selected.value = await api<Part>(`/api/parts/${part.code}`)
    locDraft.value = { level: selected.value.level || 1, bin: selected.value.bin || 1, height: selected.value.height || 'mid' }
    bomView.value = null
    error.value = ''
  } catch {
    fail()
  }
}

async function retreat(part: Part) {
  try {
    const updated = await api<Part>(`/api/parts/${part.code}/retreat`, { method: 'POST' })
    const i = parts.value.findIndex((p) => p.code === updated.code)
    if (i >= 0) parts.value[i] = updated
    if (selected.value?.code === updated.code) selected.value = updated
    message.value = t.value.retreated(updated.code, statusLabel(updated))
    logHistory({ kind: 'retreated', code: updated.code, status: updated.status })
    error.value = ''
  } catch { fail() }
}
async function advance(part: Part) {
  try {
    const updated = await api<Part>(`/api/parts/${part.code}/advance`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ expectedStatus: part.status }) })
    const i = parts.value.findIndex((p) => p.code === updated.code)
    if (i >= 0) parts.value[i] = updated
    if (selected.value?.code === updated.code) selected.value = updated
    message.value = t.value.became(updated.code, statusLabel(updated))
    logHistory({ kind: 'became', code: updated.code, status: updated.status })
    justAdvanced.value = updated.code
    setTimeout(() => { if (justAdvanced.value === updated.code) justAdvanced.value = '' }, 900)
    error.value = ''
  } catch {
    await load()
  }
}

const resetArm = ref(false)
let resetTimer: ReturnType<typeof setTimeout> | undefined = undefined
async function resetSample() {
  if (!resetArm.value) {
    resetArm.value = true
    message.value = t.value.resetSure
    resetTimer = setTimeout(() => { resetArm.value = false }, 4000)
    return
  }
  clearTimeout(resetTimer); resetArm.value = false
  try {
    await api<unknown>('/api/reset', { method: 'POST' })
    selected.value = null
    bomView.value = null
    await load()
    message.value = t.value.resetDone
    logHistory({ kind: 'reset' })
  } catch {
    fail()
  }
}

async function openBom(part: Part) {
  try {
    const view = await api<BomView>(`/api/bom/${part.code}`)
    bomView.value = view
    selected.value = view.parent
    error.value = ''
  } catch {
    fail()
  }
}

const visibleParts = computed(() => {
  if (statusFilter.value === null) return parts.value
  // The "stopped" tile counts two statuses, so it filters both.
  if (statusFilter.value === 'stopped') return parts.value.filter((p) => p.status < 2)
  return parts.value.filter((p) => p.status === statusFilter.value)
})
const rawCounts = computed(() => t.value.statuses.map((_, i) => parts.value.filter((p) => p.status === i).length))
const storyName = (p: Part) => partName(p).replace(/（[^）]*）$/, '').replace(/ \([^)]*\)$/, '')
const storyText = computed(() => {
  const pool = allParts.value.length ? allParts.value : parts.value
  const out: string[] = []
  const insp = pool.filter((p) => p.status === 1)
  if (insp.length) out.push(t.value.storyInsp(insp.slice(0, 2).map(storyName), Math.max(0, insp.length - 2)))
  const kits = pool.map((p) => ({ part: p, k: kitState(p) })).filter((x): x is { part: Part; k: { total: number; left: number; missing: Part[] } } => !!x.k && x.k.left > 0)
  if (kits.length) {
    const clauses = kits.slice(0, 2).map((x) => t.value.storyKitHead(storyName(x.part), x.part.code, x.k.missing.slice(0, 2).map(storyName), Math.max(0, x.k.missing.length - 2)))
    out.push(clauses.join(t.value.storyClauseSep) + t.value.storyKitTail(Math.max(0, kits.length - 2), kits.length))
  }
  return out.join(' ')
})
const counts = computed(() =>
  t.value.statuses.map((label, i) =>
    t.value.count(label, parts.value.filter((p) => p.status === i).length),
  ),
)

function focusSearch() {
  statusFilter.value = null
  const el = document.querySelector('[data-testid="search-input"]') as HTMLElement | null
  el?.focus()
}
function topLayer(): HTMLElement | null {
  for (const id of ['lightbox', 'palette', 'elevation', 'lineage-map', 'account-panel', 'part-card']) {
    const el = document.querySelector(`[data-testid="${id}"]`)
    if (el) return el as HTMLElement
  }
  return null
}
function onKey(e: KeyboardEvent) {
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    paletteOpen.value = !paletteOpen.value
    paletteIndex.value = 0
    nextTick(() => (document.querySelector('[data-testid=palette-input]') as HTMLElement | null)?.focus())
    return
  }
  if (e.key === 'Tab') {
    const layer = topLayer()
    if (layer) {
      const f = [...layer.querySelectorAll<HTMLElement>('button, input, select, [href]')].filter((el) => !(el as HTMLButtonElement).disabled && el.offsetParent !== null)
      if (!f.length) { e.preventDefault(); layer.focus?.() }
      else {
        const first = f[0], last = f[f.length - 1]
        if (e.shiftKey && (document.activeElement === first || !layer.contains(document.activeElement))) { e.preventDefault(); last.focus() }
        else if (!e.shiftKey && (document.activeElement === last || !layer.contains(document.activeElement))) { e.preventDefault(); first.focus() }
      }
    }
    return
  }
  if (paletteOpen.value) {
    if (e.key === 'ArrowDown') { e.preventDefault(); paletteIndex.value = Math.min(paletteIndex.value + 1, commands.value.length - 1) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); paletteIndex.value = Math.max(paletteIndex.value - 1, 0) }
    else if (e.key === 'Enter') runCommand(commands.value[paletteIndex.value])
    else if (e.key === 'Escape') paletteOpen.value = false
    return
  }
  if (e.key === 'Escape') {
    if (lightbox.value) { lightbox.value = null; return }
    if (elevOpen.value) { elevOpen.value = false; return }
    if (mapOpen.value) { mapOpen.value = false; return }
    if (langOpen.value) { langOpen.value = false; return }
    selected.value = null; bomView.value = null; accountOpen.value = false; return
  }
  // The layers above are modal: shelf shortcuts (/, j, k, digits) must
  // not leak through and change the shelf behind an open dialog.
  if (topLayer()) return
  if (typing) return
  if (e.key === '/') { e.preventDefault(); focusSearch() }
  else if (e.key === 'j') { kbdIndex.value = Math.min(kbdIndex.value + 1, visibleParts.value.length - 1); nextTick(() => document.querySelector('.row.kbd')?.scrollIntoView({ block: 'nearest' })) }
  else if (e.key === 'k') { kbdIndex.value = Math.max(kbdIndex.value - 1, 0); nextTick(() => document.querySelector('.row.kbd')?.scrollIntoView({ block: 'nearest' })) }
  else if (e.key === 'Enter' && visibleParts.value[kbdIndex.value]) openCard(visibleParts.value[kbdIndex.value])
  else if (['1', '2', '3', '4'].includes(e.key)) statusFilter.value = Number(e.key) - 1
  else if (e.key === '0') statusFilter.value = null
}

// Stored JSON can be truncated or hand-edited; a parse throw here would
// blank the whole app, so every stored value goes through this guard.
function storedJson<T>(key: string, fallback: T): T {
  try {
    const v = JSON.parse(localStorage.getItem(key) as string)
    return v === null || v === undefined ? fallback : v
  } catch { return fallback }
}

interface HistoryEntry {
  kind?: string
  code?: string
  status?: number
  n?: number
  fmt?: string
  text?: string
  at?: string
}

const accountOpen = ref(false)
const appearance = ref((() => { const v = storedJson<{ tone?: string; radius?: string }>('compactshelf-appearance', {}); return { tone: 'tico', radius: 'std', ...(typeof v === 'object' && v ? v : {}) } })())
const RADII: Record<string, string> = { sharp: '0px', std: '4px', round: '12px' }
function applyAppearance() {
  document.documentElement.dataset.tone = appearance.value.tone
  document.documentElement.style.setProperty('--radius', RADII[appearance.value.radius] || '4px')
  localStorage.setItem('compactshelf-appearance', JSON.stringify(appearance.value))
}
const theme = ref(localStorage.getItem('compactshelf-theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'))
const lightbox = ref<Part | null>(null)
const pendingImport = ref<{ rows: Record<string, unknown>[]; added: number; removed: number; changed: number } | null>(null)
const histPrefs = ref((() => { const v = storedJson<{ keep?: unknown; show?: unknown }>('compactshelf-history-prefs', {}); return { keep: typeof v?.keep === 'number' && Number.isFinite(v.keep) ? v.keep : 20, show: typeof v?.show === 'number' && Number.isFinite(v.show) ? v.show : 6 } })())
const historyLog = ref<HistoryEntry[]>((() => { const v = storedJson<HistoryEntry[]>('compactshelf-history', []); return Array.isArray(v) ? v : [] })())
function historyTime(at: string | undefined) {
  const d = new Date(at as string)
  if (Number.isNaN(d.getTime())) return at
  return d.toLocaleTimeString(lang.value === 'en' ? 'en-US' : lang.value, { hour: '2-digit', minute: '2-digit', hour12: lang.value === 'en' })
}
function historyParts(text: string) {
  const m = text.match(/^(.*?)\s+((?:在庫|Qty|Qtà)\s+\d+)$/)
  return m ? { main: m[1], tail: m[2] } : { main: text, tail: '' }
}
const clearArm = ref(false)
let clearTimer: ReturnType<typeof setTimeout> | undefined = undefined
function clearHistory() {
  if (!clearArm.value) { clearArm.value = true; clearTimer = setTimeout(() => { clearArm.value = false }, 4000); return }
  clearTimeout(clearTimer); clearArm.value = false
  historyLog.value = []
  localStorage.removeItem('compactshelf-history')
  message.value = t.value.histCleared
}
function logHistory(entry: string | HistoryEntry) {
  const e = typeof entry === 'string' ? { text: entry } : entry
  historyLog.value = [{ at: new Date().toISOString(), ...e }, ...historyLog.value].slice(0, histPrefs.value.keep)
  localStorage.setItem('compactshelf-history', JSON.stringify(historyLog.value))
}
function historyText(h: HistoryEntry) {
  if (!h.kind) return h.text || ''
  const tt = t.value
  switch (h.kind) {
    case 'became': return tt.became(h.code as string, tt.statuses[h.status ?? -1])
    case 'retreated': return tt.retreated(h.code as string, tt.statuses[h.status ?? -1])
    case 'reset': return tt.resetDone
    case 'imported': return tt.imported(h.n as number)
    case 'exported': return `${tt.exportLabel} ${h.fmt}`
    case 'bulk': return `${tt.bulkAdvance}: ${h.n}`
    case 'qty': return `${h.code} ${tt.colQty} ${h.n}`
    case 'loc': return tt.locSaved(h.code as string)
    default: return h.text || ''
  }
}
function toggleTheme() {
  theme.value = theme.value === 'dark' ? 'light' : 'dark'
  localStorage.setItem('compactshelf-theme', theme.value)
  document.documentElement.dataset.theme = theme.value
applyAppearance()
}
const paletteOpen = ref(false)
const langOpen = ref(false)
function onDocClick(e: MouseEvent) { if (langOpen.value && !(e.target as HTMLElement | null)?.closest('.lang-wrap')) langOpen.value = false }
const historyOpen = ref(false)
const viewMode = ref(localStorage.getItem('compactshelf-view') === 'table' ? 'table' : 'cards')
type SortKey = 'code' | 'name' | 'status' | 'location' | 'qty'
const sortKey = ref<SortKey>('code'); const sortDir = ref(1)
const checked = ref<Set<string>>(new Set())
const sortedParts = computed(() => [...visibleParts.value].sort((a,b) => {
  const k = sortKey.value
  const va = k==='name' ? partName(a) : a[k]; const vb = k==='name' ? partName(b) : b[k]
  return (typeof va === 'number' ? va - (vb as number) : String(va).localeCompare(String(vb))) * sortDir.value
}))
const issues = computed(() => {
  const pool = allParts.value.length ? allParts.value : parts.value
  const codes = pool.map(p=>p.code); const out=[]
  for (const p of pool) {
    if (codes.filter(c=>c===p.code).length>1) out.push(`${p.code} ${t.value.dup}`)
    if (p.qty===0) out.push(`${p.code} ${t.value.zero}`)
    const lin = lineageOf(p.code, edges.value)
    if (!lin.parents.length && !lin.children.length) out.push(`${p.code} ${t.value.orphan}`)
  }
  for (const e of edges.value) if (!codes.includes(e.child)) out.push(`${e.parent} ${t.value.emptyBom}`)
  return [...new Set(out)]
})
function setView(v: string){ viewMode.value=v; localStorage.setItem('compactshelf-view', v) }
function sortBy(k: SortKey){ if(sortKey.value===k) sortDir.value*=-1; else {sortKey.value=k; sortDir.value=1} }
function toggleCheck(code: string){ const n=new Set(checked.value); n.has(code)?n.delete(code):n.add(code); checked.value=n }
async function bulkAdvance(){ for(const code of checked.value) await api<unknown>(`/api/parts/${code}/advance`,{method:'POST'}); logHistory({ kind: 'bulk', n: checked.value.size }); checked.value=new Set(); await load() }
function exportSelected(){
  // The selection is shelf-wide: export from the full list, not the
  // search-filtered one, and hand download() a Blob like every other
  // export path (a plain string makes createObjectURL throw).
  const pool = allParts.value.length ? allParts.value : parts.value
  const rows = pool.filter(p=>checked.value.has(p.code))
  download('compactshelf-selected.json', new Blob([JSON.stringify(rows,null,2)], { type: 'application/json' }))
}
async function changeQty(part: Part, delta: number){ try { const u=await api<Part>(`/api/parts/${part.code}/qty`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({delta, expectedQty: part.qty})}); const i=parts.value.findIndex(p=>p.code===u.code); if(i>=0) parts.value[i]={...parts.value[i],qty:u.qty}; logHistory({ kind: 'qty', code: u.code, n: u.qty }) } catch { await load() } }
const FLAG_SVG = {
  ja: '<svg viewBox="0 0 20 15" width="20" height="15" aria-hidden="true"><rect width="20" height="15" fill="#fff"/><circle cx="10" cy="7.5" r="3.4" fill="#bc002d"/></svg>',
  en: '<svg viewBox="0 0 20 15" width="20" height="15" aria-hidden="true"><rect width="20" height="15" fill="#012169"/><path d="M0,0 L20,15 M20,0 L0,15" stroke="#fff" stroke-width="3"/><path d="M0,0 L20,15 M20,0 L0,15" stroke="#c8102e" stroke-width="1.2"/><path d="M10,0 V15 M0,7.5 H20" stroke="#fff" stroke-width="5"/><path d="M10,0 V15 M0,7.5 H20" stroke="#c8102e" stroke-width="3"/></svg>',
  it: '<svg viewBox="0 0 20 15" width="20" height="15" aria-hidden="true"><rect width="6.7" height="15" fill="#009246"/><rect x="6.7" width="6.6" height="15" fill="#fff"/><rect x="13.3" width="6.7" height="15" fill="#ce2b37"/></svg>',
}
const LANGS: { code: Lang; name: string }[] = [{code:'ja',name:'日本語'},{code:'en',name:'English'},{code:'it',name:'Italiano'}]
const paletteQuery = ref('')
const paletteIndex = ref(0)
const kbdIndex = ref(-1)
const account = ref((() => { const v = storedJson('compactshelf-account', {}); return { name: '', email: '', ...(typeof v === 'object' && v ? v : {}) } })())
function saveAccount() {
  localStorage.setItem('compactshelf-account', JSON.stringify(account.value))
  localStorage.setItem('compactshelf-history-prefs', JSON.stringify(histPrefs.value))
  historyLog.value = historyLog.value.slice(0, histPrefs.value.keep)
  localStorage.setItem('compactshelf-history', JSON.stringify(historyLog.value))
  message.value = t.value.saved
  accountOpen.value = false
}
function exportParts(kind: string) {
  logHistory({ kind: 'exported', fmt: kind.toUpperCase() })
  const rows = parts.value
  if (kind === 'json') download('compactshelf-parts.json', new Blob([JSON.stringify({ parts: rows }, null, 2)], { type: 'application/json' }))
  else if (kind === 'csv') download('compactshelf-parts.csv', new Blob(['\ufeff' + toCsv(rows)], { type: 'text/csv' }))
  else download('compactshelf-parts.xlsx', toXlsx(rows))
}
async function importParts(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file) takeImportFile(file)
}
async function takeImportFile(file: File) {
  if (demoMode.value) return
  // A new file replaces the pending diff at once: if this file turns
  // out unreadable, no stale diff from an earlier file may stay behind.
  pendingImport.value = null
  try {
    let rows: Record<string, unknown>[]
    if (file.name.endsWith('.json')) {
      const data = JSON.parse(await file.text())
      rows = Array.isArray(data) ? data : data.parts
    } else if (file.name.endsWith('.csv')) rows = parseCsv(await file.text())
    else if (file.name.endsWith('.xlsx')) rows = await parseXlsx(file)
    else throw new Error('unknown type')
    const before = new Map(parts.value.map((part) => [part.code, JSON.stringify(part)]))
    const after = new Map(rows.map((r) => [String(r.code), r]))
    pendingImport.value = {
      rows,
      added: [...after.keys()].filter((c) => !before.has(c)).length,
      removed: [...before.keys()].filter((c) => !after.has(c)).length,
      changed: [...after.entries()].filter(([c, r]) => before.has(c) && Number(r.status ?? 0) !== parts.value.find((part) => part.code === c)?.status).length,
    }
  } catch {
    error.value = t.value.importFailed
  }
}

const commands = computed(() => {
  const q = paletteQuery.value.trim().toLowerCase()
  const all = [
    ...parts.value.map((part) => ({ label: `${part.code} ${partName(part)}`, run: () => openCard(part) })),
    ...t.value.statuses.map((label, i) => ({ label: `${t.value.status}: ${label}`, run: () => { statusFilter.value = i } })),
    { label: `${t.value.exportLabel} JSON`, run: () => exportParts('json') },
    { label: `${t.value.exportLabel} CSV`, run: () => exportParts('csv') },
    { label: `${t.value.exportLabel} XLSX`, run: () => exportParts('xlsx') },
    { label: t.value.reset, run: resetSample },
    { label: '日本語', run: () => setLang('ja') },
    { label: 'English', run: () => setLang('en') },
    { label: 'Italiano', run: () => setLang('it') },
  ]
  return q ? all.filter((c) => c.label.toLowerCase().includes(q)) : all
})
interface Command { label: string; run: () => void }
function runCommand(cmd: Command | undefined) {
  paletteOpen.value = false
  paletteQuery.value = ''
  cmd?.run()
}
// Shareable state: ?q=&status=&part=&lang= mirrors the shelf.
function syncUrl() {
  const params = new URLSearchParams()
  if (query.value) params.set('q', query.value)
  if (statusFilter.value !== null) params.set('status', String(statusFilter.value))
  if (selected.value) params.set('part', selected.value.code)
  params.set('lang', lang.value)
  history.replaceState(null, '', `${location.pathname}?${params}`)
}
watch([query, statusFilter, selected, lang], syncUrl)
async function restoreFromUrl() {
  const params = new URLSearchParams(location.search)
  const langParam = params.get('lang')
  if (langParam === 'ja' || langParam === 'en' || langParam === 'it') setLang(langParam)
  query.value = params.get('q') || ''
  const st = params.get('status')
  await load()
  // An out-of-range or non-numeric status must not blank the shelf or
  // poison the URL (NaN): anything unrecognised falls back to "all".
  const stNum = Number(st)
  statusFilter.value = st === 'stopped' ? 'stopped'
    : st !== null && st !== '' && Number.isInteger(stNum) && stNum >= 0 && stNum < statuses.value.length ? stNum : null
  const code = params.get('part')
  const found = code && parts.value.find((part) => part.code === code)
  if (found) await openCard(found)
  else if (code) {
    // The part may sit outside the q filter; a direct link still opens it.
    try { await api<unknown>(`/api/parts/${encodeURIComponent(code)}`); await openCard({ code }) } catch { /* not on the shelf: drop it */ }
  }
  syncUrl()
}

async function applyImport() {
  const pending = pendingImport.value
  if (!pending) { error.value = t.value.importFailed; return }
  try {
    const res = await api<{ count: number }>('/api/import', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ parts: pending.rows }) })
    pendingImport.value = null
    statusFilter.value = null
    await load()
    message.value = t.value.imported(res.count)
    logHistory({ kind: 'imported', n: res.count })
    error.value = ''
  } catch (e) {
    // api() enriches its errors with the server's error name and code.
    const err = e as { serverError?: string; code?: string }
    if (err.serverError === 'duplicate code') error.value = t.value.importDup(err.code as string)
    else if (['bad status', 'bad qty', 'bad level', 'bad bin', 'bad name'].includes(err.serverError as string)) error.value = t.value.importBad(err.code as string)
    else error.value = t.value.importFailed
  }
}
watch([selected, accountOpen, lightbox, mapOpen, elevOpen], () => {
  nextTick(() => {
    const layer = topLayer()
    if (!layer) return
    const target = (layer.querySelector('button') || layer.querySelector('input, select') || layer) as HTMLElement
    target.focus?.()
  })
})
onMounted(() => {
  window.addEventListener('dragenter', onDragEnter); window.addEventListener('dragleave', onDragLeave); window.addEventListener('dragover', (e) => e.preventDefault()); window.addEventListener('drop', (e) => { e.preventDefault(); onDrop(e) })
  document.documentElement.dataset.theme = theme.value
  applyAppearance()
  applyLang()
  restoreFromUrl()
  window.addEventListener('keydown', onKey)
  window.addEventListener('click', onDocClick)
})
onUnmounted(() => { window.removeEventListener('keydown', onKey); window.removeEventListener('click', onDocClick) })
</script>

<template>
  <main class="page">
    <header>
      <div class="head-row">
        <h1 class="lockup"><img class="logo" src="/logo.svg" alt="" /><span><strong>compact</strong>shelf</span></h1>
        <div class="lang-switch">
        <span class="lang-wrap">
          <button class="lang-btn" data-testid="lang-open" aria-haspopup="true" :aria-expanded="langOpen" :aria-label="langName" @click="langOpen = !langOpen"><span class="flag" v-html="FLAG_SVG[lang]"></span> <span class="lang-name">{{ langName }}</span> ▾</button>
          <span v-if="langOpen" class="lang-menu" data-testid="lang-menu">
            <button v-for="l in LANGS" :key="l.code" :class="{ on: lang === l.code }" @click="setLang(l.code); langOpen = false"><span class="flag" v-html="FLAG_SVG[l.code]"></span> {{ l.name }}</button>
          </span>
        </span>
        <button class="account-btn" data-testid="theme-toggle" :aria-label="theme === 'dark' ? t.toLight : t.toDark" :title="theme === 'dark' ? t.toLight : t.toDark" @click="toggleTheme"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/></svg></button><button class="account-btn" data-testid="account-open" :aria-label="t.account" :title="t.account" @click="accountOpen = true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="8" r="3.6"/><path d="M4.5 20c1.4-3.6 4.2-5.4 7.5-5.4s6.1 1.8 7.5 5.4"/></svg></button>
      </div>
      </div>
      <p class="intro" data-testid="intro-line">{{ t.introA }} <button class="intro-code" @click="openByCode('GWY-100')">GWY-100</button> {{ t.introB }} <a class="intro-gh" href="https://github.com/taisukey/compactshelf" target="_blank" rel="noopener">GitHub</a></p>
      <p class="band" data-testid="status-band">
        {{ t.bandOk(rawCounts[0] + rawCounts[1], rawCounts[3]) }}
        <span class="band-sub">{{ t.showing(parts.length, counts.join(' / ')) }}</span>
        <span v-if="storyText" class="band-sub" data-testid="story-line">{{ storyText }}</span>
      </p>
      <div class="tiles">
        <button class="tile" @click="focusSearch"><span>{{ t.tiles[0] }}</span><strong>{{ parts.length }}</strong></button>
        <button class="tile" :class="{ on: statusFilter === 'stopped' }" @click="statusFilter = 'stopped'"><span>{{ t.stopped }}</span><strong>{{ rawCounts[0] + rawCounts[1] }}</strong></button>
        <button v-if="!demoMode" class="tile" :class="{ on: resetArm }" data-testid="reset-sample" @click="resetSample"><span>{{ resetArm ? t.resetSure : t.tiles[2] }}</span><strong>↺</strong></button><div v-else class="tile tile-note" data-testid="reset-off"><span>{{ t.tiles[2] }}</span><strong class="tile-note-text">{{ t.demoOff }}</strong></div>
      </div>
    </header>

    <label class="search">
      <svg class="search-icon" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.8-3.8"/></svg>
      <input
        v-model="query"
        data-testid="search-input"
        type="search"
        :placeholder="t.searchHint"
        @input="load"
      />
    </label>

    <div class="io-bar">
      <span class="io-group"><span class="io-k">{{ t.exportLabel }}</span><span class="io-seg"><button data-testid="export-json" @click="exportParts('json')">JSON</button><button data-testid="export-csv" @click="exportParts('csv')">CSV</button><button data-testid="export-xlsx" @click="exportParts('xlsx')">XLSX</button></span></span>
      <span class="io-group"><span class="io-k">{{ t.importLabel }}</span><span v-if="demoMode" class="io-note" data-testid="import-off">{{ t.importOff }}</span><label v-else class="import-btn">{{ t.importFile }}<input data-testid="import-file" type="file" accept=".json,.csv,.xlsx" hidden @change="importParts" /></label></span>
    </div>

    <div v-if="pendingImport" class="diff-bar" data-testid="import-diff">
      <span>{{ t.diff(pendingImport.added, pendingImport.changed, pendingImport.removed) }}</span>
      <button data-testid="import-apply" @click="applyImport">{{ t.apply }}</button>
      <button @click="pendingImport = null">{{ t.cancel }}</button>
    </div>
    <p v-if="error" class="error" role="alert" data-testid="error">{{ error }}</p>
    <Transition name="fade"><p v-if="message" class="message" data-testid="message">{{ message }}</p></Transition>

    <div class="db-bar">
      <button data-testid="lineage-map-open" @click="openMap">{{ t.mapOpen }}</button>
      <button data-testid="elevation-open" @click="openElevation">{{ t.elevOpen }}</button>
      <span class="view-toggle">
        <button :class="{on:viewMode==='cards'}" data-testid="view-cards" @click="setView('cards')">{{ t.cards }}</button>
        <button :class="{on:viewMode==='table'}" data-testid="view-table" @click="setView('table')">{{ t.table }}</button>
      </span>
      <span class="check-strip" data-testid="checks">{{ t.check }}：{{ issues.length ? issues.join('、') : t.noIssue }}</span>
      <span v-if="checked.size" class="bulk-bar" data-testid="bulk">
        {{ t.selected(checked.size) }}
        <button @click="bulkAdvance">{{ t.bulkAdvance }}</button>
        <button @click="exportSelected">{{ t.exportSel }}</button>
      </span>
    </div>

    <div class="work">
    <aside class="side">
      <h2>{{ t.status }}</h2>
      <button :class="{ on: statusFilter === null }" @click="statusFilter = null">{{ t.all }}<span class="badge">{{ parts.length }}</span></button>
      <button v-for="(label, i) in t.statuses" :key="label" :class="{ on: statusFilter === i }" @click="statusFilter = i">
        <span class="dot" :class="`s${i}`"></span>{{ label }}<span class="badge">{{ rawCounts[i] }}</span>
      </button>
      <h2 class="hist-head">{{ t.history }} <button class="link hist-clear" data-testid="hist-clear" @click="clearHistory">{{ clearArm ? t.clearSure : t.clearHist }}</button></h2>
      <ul class="history" data-testid="history">
        <li v-for="(h, i) in historyLog.slice(0, historyOpen ? histPrefs.keep : histPrefs.show)" :key="i"><span class="hist-time">{{ historyTime(h.at) }}</span><span class="hist-main">{{ historyParts(historyText(h)).main }}</span><span class="hist-tail">{{ historyParts(historyText(h)).tail }}</span></li>
      </ul>
      <button v-if="historyLog.length > histPrefs.show" class="history-more" data-testid="history-more" @click="historyOpen = !historyOpen">{{ historyOpen ? t.less : t.more(historyLog.length - histPrefs.show) }}</button>
    </aside>
    <div v-if="viewMode==='table'" class="table-scroll"><table class="db-table" data-testid="db-table">
        <thead><tr>
          <th></th>
          <th><button @click="sortBy('code')">{{ t.colCode }} ↕</button></th>
          <th><button @click="sortBy('name')">{{ t.colName }} ↕</button></th>
          <th><button @click="sortBy('status')">{{ t.colStatus }} ↕</button></th>
          <th><button @click="sortBy('location')">{{ t.colShelf }} ↕</button></th>
          <th><button @click="sortBy('qty')">{{ t.colQty }} ↕</button></th>
          <th></th>
        </tr></thead>
        <tbody>
          <tr v-for="part in sortedParts" :key="part.code">
            <td><input type="checkbox" :checked="checked.has(part.code)" @change="toggleCheck(part.code)" /></td>
            <td><button class="code-link" @click="openCard(part)">{{ part.code }}</button></td>
            <td>{{ partName(part) }}<span v-if="relOf(part.code).parents.length || relOf(part.code).children.length" class="rel-sub"><button v-for="code in relOf(part.code).parents" :key="code" class="rel-jump" :data-testid="`table-parent-${part.code}`" @click="openByCode(code)">{{ t.relParent }} {{ code }} →</button><span v-if="relOf(part.code).children.length">{{ t.relChild }} {{ relOf(part.code).children.length }}<span v-if="kitState(part)" class="kit" :class="{ ok: kitState(part)!.left === 0 }">{{ kitState(part)!.left === 0 ? t.kitOk : t.kitWait + kitState(part)!.left + t.kitUnit }}</span></span></span></td>
            <td><span class="dot" :class="`s${part.status}`"></span>{{ statusLabel(part) }}</td>
            <td>{{ fullLoc(part) }}</td>
            <td class="qty-cell"><button @click="changeQty(part,-1)">−</button>{{ part.qty }}<button @click="changeQty(part,1)">＋</button></td>
            <td><button class="advance" :disabled="part.status>=3" @click="advance(part)">{{ t.advance }} →</button></td>
          </tr>
        </tbody>
      </table></div>
      <TransitionGroup v-else name="rows" tag="ul" class="list">
      <li v-for="(part, i) in visibleParts" :key="part.code" class="row" :class="{ pulse: justAdvanced === part.code, kbd: i === kbdIndex }" :style="{ animationDelay: `${Math.min(i, 11) * 35}ms` }">
        <img class="thumb" :src="`/parts/${part.code}.jpg`" alt="" loading="lazy" />
        <button class="row-main" :data-testid="`part-${part.code}`" @click="openCard(part)">
          <span class="code">{{ part.code }}</span>
          <span class="name">{{ partName(part) }}</span>
        </button>
        <div class="row-foot">
          <span class="meta-table">
            <span class="mt-row"><span class="mt-k">{{ t.statusH }}</span><span class="mt-v"><span class="dot" :class="`s${part.status}`"></span>{{ statusLabel(part) }}</span></span>
            <span class="mt-row"><span class="mt-k">{{ t.shelf }}</span><span class="mt-v">{{ fullLoc(part) }}</span></span>
            <span class="mt-row"><span class="mt-k">{{ t.stock }}</span><span class="mt-v">{{ part.qty }}</span></span>
            <span class="mt-row" v-if="relOf(part.code).children.length || relOf(part.code).parents.length"><span class="mt-k">{{ t.relH }}</span><span class="mt-v"><button v-if="relOf(part.code).parents.length" class="rel-jump" @click="openByCode(relOf(part.code).parents[0])">{{ t.relParent }} {{ relOf(part.code).parents[0] }} →</button><span v-else-if="relOf(part.code).children.length">{{ t.relChild }} {{ relOf(part.code).children.length }}<span v-if="kitState(part)" class="kit" :class="{ ok: kitState(part)!.left === 0 }">{{ kitState(part)!.left === 0 ? t.kitOk : t.kitWait + kitState(part)!.left + t.kitUnit }}</span></span></span></span>
          </span>
        <button
          class="advance"
          :data-testid="`advance-${part.code}`"
          :disabled="part.status >= statuses.length - 1"
          @click="advance(part)"
        >
          {{ t.advance }} →
        </button>
        </div>
      </li>
      <li v-if="visibleParts.length === 0" class="empty">{{ t.empty }}</li>
    </TransitionGroup>
    </div>

    <Transition name="fade"><div v-if="selected" class="backdrop" @click="selected = null; bomView = null"></div></Transition>
    <Transition name="drawer"><section v-if="selected" class="card drawer" data-testid="part-card" role="dialog" aria-modal="true" :aria-label="selected.code" :style="{ width: `min(${drawerW}px, 96vw)` }">
      <span class="drawer-grip" data-testid="drawer-grip" @pointerdown="startDrawerResize" @dblclick="resetDrawerW"></span>
      <div class="photo" @click="lightbox = selected"><img :src="`/parts/${selected.code}.jpg`" :alt="partName(selected)" /></div>
      <div class="card-body">
        <h2>{{ selected.code }}　{{ partName(selected) }}</h2>
        <div class="drawer-meta">
          <span class="mt-row"><span class="mt-k">{{ t.status }}</span><span class="mt-v"><span class="dot" :class="`s${selected.status}`"></span><span data-testid="card-status">{{ statusLabel(selected) }}</span></span></span>
          <span class="mt-row"><span class="mt-k">{{ t.place }}</span><span class="mt-v">{{ t.shelf }} {{ fullLoc(selected) }}（{{ t.height }}：{{ heightLabel(selected) }}）</span></span>
          <span class="mt-row"><span class="mt-k">{{ t.stock }}</span><span class="mt-v">{{ selected.qty }}</span></span>
        </div>
          <div class="loc-edit" data-testid="loc-edit">
            <label>{{ t.level }} <select v-model.number="locDraft.level"><option v-for="n in 5" :key="n" :value="n">{{ n }}</option></select></label>
            <label>{{ t.bin }} <select v-model.number="locDraft.bin"><option v-for="n in 6" :key="n" :value="n">{{ n }}</option></select></label>
            <label>{{ t.height }} <select v-model="locDraft.height"><option value="low">{{ t.hLow }}</option><option value="mid">{{ t.hMid }}</option><option value="high">{{ t.hHigh }}</option></select></label>
            <button class="link loc-save-link" data-testid="loc-save" @click="saveLoc">{{ t.saveLoc }}</button>
          </div>
        <p v-if="partNote(selected)" class="note-line"><span class="note-k">{{ t.note }}</span>{{ partNote(selected) }}</p>
        <div class="card-actions">
          <button
            data-testid="card-advance"
            :disabled="selected.status >= statuses.length - 1"
            @click="advance(selected)"
          >
            {{ t.cardAdvance }}
          </button>
          <button @click="selected = null; bomView = null">{{ t.close }}</button>
          <button v-if="selected.status > 0" class="link retreat-link" data-testid="card-retreat" @click="retreat(selected)">{{ t.cardRetreat }}</button>
        </div>

        <p v-if="diveStack.length" class="crumbs" data-testid="crumbs"><button class="link" data-testid="dive-back" @click="diveBack">← {{ t.back }}</button><span>{{ diveStack.join(' › ') }} › {{ selected.code }}</span></p>
        <div class="lineage" data-testid="lineage">
          <h3>{{ t.lineage }}</h3>
          <p v-if="lineage.parents.length">{{ t.parent }}：<button v-for="code in lineage.parents" :key="code" class="link" @click="openCard({code}, true)">{{ code }}</button></p>
          <ul v-if="lineage.children.length" class="tree">
            <li class="tree-root">{{ selected.code }}</li>
            <li v-for="(e, i) in lineage.children" :key="e.child"><span>{{ i === lineage.children.length - 1 ? '└─' : '├─' }}</span><button class="link" @click="openCard({code: e.child}, true)">{{ e.child }}</button><span>× {{ e.qty }}</span><span class="tree-sub">{{ childInfo(e.child) }}</span></li>
          </ul>
        </div>
      </div>
    </section></Transition>

    <Transition name="fade"><div v-if="accountOpen" class="backdrop" @click="accountOpen = false"></div></Transition>
    <Transition name="drawer"><section v-if="accountOpen" class="card drawer" data-testid="account-panel" role="dialog" aria-modal="true" :aria-label="t.account">
      <div class="card-body">
        <h2>{{ t.account }}</h2>
        <label class="field"><span>{{ t.name }}</span><input v-model="account.name" data-testid="account-name" type="text" /></label>
        <label class="field"><span>{{ t.email }}</span><input v-model="account.email" data-testid="account-email" type="email" /></label>
        <label class="field"><span>{{ t.language }}</span>
          <select :value="lang" @change="setLang(($event.target as HTMLSelectElement).value as Lang)">
            <option value="ja">日本語</option><option value="en">English</option><option value="it">Italiano</option>
          </select>
        </label>
        <div class="field"><span>{{ t.appearance }} — {{ t.tone }}</span><div class="seg">
          <button type="button" :class="{on: appearance.tone==='tico'}" @click="appearance.tone='tico'; applyAppearance()">{{ t.toneTico }}</button>
          <button type="button" :class="{on: appearance.tone==='navy'}" @click="appearance.tone='navy'; applyAppearance()">{{ t.toneNavy }}</button>
          <button type="button" :class="{on: appearance.tone==='moss'}" @click="appearance.tone='moss'; applyAppearance()">{{ t.toneMoss }}</button>
        </div></div>
        <div class="field"><span>{{ t.radius }}</span><div class="seg">
          <button type="button" :class="{on: appearance.radius==='sharp'}" @click="appearance.radius='sharp'; applyAppearance()">{{ t.rSharp }}</button>
          <button type="button" :class="{on: appearance.radius==='std'}" @click="appearance.radius='std'; applyAppearance()">{{ t.rStd }}</button>
          <button type="button" :class="{on: appearance.radius==='round'}" @click="appearance.radius='round'; applyAppearance()">{{ t.rRound }}</button>
        </div></div>
        <label class="field"><span>{{ t.histKeep }}</span>
          <select v-model.number="histPrefs.keep" data-testid="hist-keep"><option :value="10">10</option><option :value="20">20</option><option :value="50">50</option><option :value="100">100</option></select>
        </label>
        <label class="field"><span>{{ t.histShow }}</span>
          <select v-model.number="histPrefs.show" data-testid="hist-show"><option :value="3">3</option><option :value="6">6</option><option :value="10">10</option><option :value="20">20</option></select>
        </label>
        <p class="note">{{ t.accountNote }}</p>
        <div class="card-actions">
          <button data-testid="account-save" @click="saveAccount">{{ t.save }}</button>
          <button @click="accountOpen = false">{{ t.close }}</button>
        </div>
      </div>
    </section></Transition>


    <div v-if="mapOpen" class="backdrop" @click.self="mapOpen = false">
      <section class="card map-card" role="dialog" aria-modal="true" :aria-label="t.mapTitle" data-testid="lineage-map">
        <h2>{{ t.mapTitle }}</h2>
        <div class="chart-wrap"><svg class="chart" :viewBox="`0 0 640 ${chartH}`" data-testid="lineage-chart">
          <g v-for="tree in chartTrees" :key="tree.root.part.code">
            <path v-for="(d, i) in tree.paths" :key="i" :d="d" class="edge" />
            <text v-for="(k, i) in tree.kids" :key="'q'+i" :x="300" :y="k.cy - 6" class="qty-t">×{{ k.edge.qty }}</text>
            <g class="node" tabindex="0" role="button" :aria-label="tree.root.part.code" @click="mapOpen = false; openCard(tree.root.part)" @keydown.enter.prevent="mapOpen = false; openCard(tree.root.part)" @keydown.space.prevent="mapOpen = false; openCard(tree.root.part)">
              <rect :x="tree.root.x" :y="tree.root.y" :width="tree.root.w" :height="tree.root.h" rx="6" />
              <circle :cx="tree.root.x + 16" :cy="tree.root.cy" r="5" :fill="nodeFill(tree.root.part.status)" />
              <text :x="tree.root.x + 28" :y="tree.root.cy - 2" class="code-t">{{ tree.root.part.code }}</text>
              <text :x="tree.root.x + 28" :y="tree.root.cy + 14" class="name-t">{{ chartName(tree.root.part, 30) }}</text>
            </g>
            <g v-for="k in tree.kids" :key="k.part.code" class="node" tabindex="0" role="button" :aria-label="k.part.code" @click="mapOpen = false; openCard(k.part)" @keydown.enter.prevent="mapOpen = false; openCard(k.part)" @keydown.space.prevent="mapOpen = false; openCard(k.part)">
              <rect :x="k.x" :y="k.y" :width="k.w" :height="k.h" rx="6" />
              <circle :cx="k.x + 16" :cy="k.cy" r="5" :fill="nodeFill(k.part.status)" />
              <text :x="k.x + 28" :y="k.cy - 2" class="code-t">{{ k.part.code }}</text>
              <text :x="k.x + 28" :y="k.cy + 14" class="name-t">{{ chartName(k.part, 38) }}</text>
            </g>
          </g>
        </svg></div>
        <p v-if="mapOrphans.length" class="map-orphans" data-testid="map-orphans">{{ t.mapOrphan }}：
          <button v-for="p in mapOrphans" :key="p.code" class="rel-jump" @click="mapOpen = false; openCard(p)">{{ p.code }}</button>
        </p>
        <div class="card-actions"><button @click="mapOpen = false">{{ t.close }}</button><span class="map-links"><a href="https://github.com/taisukey/keifu" target="_blank" rel="noopener">keifu (GitHub)</a><a href="https://taisukey.github.io/keifu/" target="_blank" rel="noopener">keifu (Pages)</a></span></div>
      </section>
    </div>

    <div v-if="elevOpen" class="backdrop" @click.self="elevOpen = false">
      <section class="card map-card" role="dialog" aria-modal="true" :aria-label="t.elevTitle" data-testid="elevation">
        <h2>{{ t.elevTitle }}</h2>
        <div class="racks">
          <div v-for="r in racks" :key="r.loc" class="rack">
            <div class="rack-head"><img v-if="['A','B','C','D','E'].includes(r.zone)" :src="`/racks/${r.zone}.jpg`" alt="" /><strong>{{ r.loc }}</strong></div>
            <div v-for="row in r.levels" :key="row.lv" class="rack-row">
              <span class="rack-lv">{{ row.lv }}</span>
              <span v-for="(cell, ci) in row.cells" :key="ci" class="rack-cell">
                <button v-for="p in cell" :key="p.code" class="rack-chip" @click="elevOpen = false; openCard(p)"><span class="dot" :class="`s${p.status}`"></span>{{ p.code }}<span class="rack-h">{{ heightLabel(p) }}</span></button>
              </span>
            </div>
          </div>
        </div>
        <div class="card-actions"><button @click="elevOpen = false">{{ t.close }}</button></div>
      </section>
    </div>

    <div v-if="dragOver" class="drop-veil" data-testid="drop-veil"><p>{{ t.dropHere }}</p></div>
    <Transition name="fade"><div v-if="paletteOpen" class="backdrop" @click="paletteOpen = false"></div></Transition>
    <section v-if="paletteOpen" class="palette" data-testid="palette" role="dialog" aria-modal="true" aria-label="Command palette">
      <input v-model="paletteQuery" data-testid="palette-input" type="text" placeholder="⌘K" @input="paletteIndex = 0" />
      <ul>
        <li v-for="(cmd, i) in commands" :key="cmd.label" :class="{ on: i === paletteIndex }">
          <button @click="runCommand(cmd)">{{ cmd.label }}</button>
        </li>
      </ul>
    </section>

    <div v-if="lightbox" class="lightbox" data-testid="lightbox" role="dialog" aria-modal="true" tabindex="-1" :aria-label="lightbox.code" @click="lightbox = null">
      <img :src="`/parts/${lightbox.code}.jpg`" :alt="partName(lightbox)" />
      <p>{{ lightbox.code }}　{{ partName(lightbox) }}</p>
    </div>

    <footer>
      <span class="foot-left">© 2026 Studio Tico · {{ t.footer }} · <a href="https://github.com/taisukey/compactshelf/blob/main/LICENSE" target="_blank" rel="noopener">{{ t.footLicense }}</a></span>
      <nav class="foot-links">
        <a :href="'https://github.com/taisukey/compactshelf/blob/main/' + (lang === 'ja' ? 'README.ja.md' : 'README.md')" target="_blank" rel="noopener">{{ t.footManual }}</a>
        <a href="https://github.com/taisukey/compactshelf/blob/main/CONTRIBUTING.md" target="_blank" rel="noopener">{{ t.footContrib }}</a>
        <a href="https://github.com/taisukey/compactshelf/blob/main/SUPPORT.md" target="_blank" rel="noopener">{{ t.footSupport }}</a>
        <a href="https://studiotico.com/" target="_blank" rel="noopener">studiotico.com</a>
        <a class="gh" href="https://github.com/taisukey/compactshelf" target="_blank" rel="noopener" aria-label="GitHub taisukey/compactshelf"><img src="/github.svg" alt="" /></a>
      </nav>
    </footer>
  </main>
</template>
