<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'

const query = ref('')
const statuses = ref([])
const parts = ref([])
const selected = ref(null) // part card currently open
const bomView = ref(null) // { parent, children } when BOM is open
const message = ref('')
const statusFilter = ref(null)
const justAdvanced = ref('') // Partline-style sidebar filter
const error = ref('')
// First visit follows the browser language; a chosen language is remembered.
const savedLang = localStorage.getItem('compactshelf-lang')
const lang = ref(
  savedLang === 'ja' || savedLang === 'en'
    ? savedLang
    : navigator.language?.toLowerCase().startsWith('ja')
      ? 'ja'
      : 'en',
)

const STRINGS = {
  ja: {
    title: 'compactshelf — 部品の小さな棚',
    lead: '部品の小さな棚です。探して、状態を見て、次へ進めます。',
    showing: (n, counts) => `いま ${n}件を表示しています（${counts}）`,
    count: (label, n) => `${label} ${n}件`,
    reset: '見本を最初に戻す',
    resetDone: '見本を最初の状態に戻しました',
    searchLabel: '部品コードか名前で探す',
    searchHint: '例：SEN、センサー',
    legend: '状態の色の意味',
    shelf: '棚',
    stock: '在庫',
    advance: '次へ進める',
    empty: '見つかりませんでした。言葉を変えてみてください。',
    noPhoto: '写真はまだありません',
    status: '状態',
    place: '置き場所',
    note: 'メモ',
    cardAdvance: '状態を次へ進める',
    children: '子部品を見る',
    close: '閉じる',
    bomTitle: (code) => `${code} の子部品（1段目）`,
    noChildren: '子部品はありません。',
    became: (code, label) => `${code} は「${label}」になりました`,
    loadFailed: '読み込みに失敗しました。少し待って、もう一度お試しください。',
    footer: '仕事の見本です。部品はすべて架空です。',
    statuses: ['受入待ち', '検品中', '棚入れ済み', '出庫可'],
    all: 'すべて',
    stopped: '止まっているもの',
    ready: '出せるもの',
    tiles: ['部品を探す', '子部品を見る', '見本を最初に戻す'],
    bandOk: (stopped, ready) => `止まっているもの ${stopped}件、出せるもの ${ready}件です。`,
  },
  en: {
    title: 'compactshelf — a small shelf for parts',
    lead: 'A small shelf for parts. Search, check the status, move it on.',
    showing: (n, counts) => `Showing ${n} parts (${counts})`,
    count: (label, n) => `${label} ${n}`,
    reset: 'Reset the sample',
    resetDone: 'The sample is back to its first state',
    searchLabel: 'Search by part code or name',
    searchHint: 'e.g. SEN, sensor',
    legend: 'What the status colours mean',
    shelf: 'Shelf',
    stock: 'Stock',
    advance: 'Move on',
    empty: 'Nothing found. Try different words.',
    noPhoto: 'No photo yet',
    status: 'Status',
    place: 'Location',
    note: 'Note',
    cardAdvance: 'Move the status on',
    children: 'See child parts',
    close: 'Close',
    bomTitle: (code) => `Child parts of ${code} (one level)`,
    noChildren: 'No child parts.',
    became: (code, label) => `${code} is now "${label}"`,
    loadFailed: 'Loading failed. Wait a moment and try again.',
    footer: 'A work sample. All parts are fictional.',
    statuses: ['Awaiting receipt', 'Inspecting', 'Shelved', 'Ready to ship'],
    all: 'All',
    stopped: 'Waiting',
    ready: 'Ready',
    tiles: ['Search parts', 'See child parts', 'Reset the sample'],
    bandOk: (stopped, ready) => `${stopped} waiting, ${ready} ready to ship.`,
  },
}
const t = computed(() => STRINGS[lang.value])
const statusLabel = (part) => t.value.statuses[part.status]
const partName = (part) => (lang.value === 'en' ? part.nameEn : part.name)
const partNote = (part) => (lang.value === 'en' ? part.noteEn : part.note)

function applyLang() {
  document.documentElement.lang = lang.value
  document.title = t.value.title
}

function setLang(next) {
  lang.value = next
  localStorage.setItem('compactshelf-lang', next)
  applyLang()
  message.value = ''
  error.value = ''
}

// Every call goes through here so a failure is shown, not swallowed.
async function api(path, options) {
  const res = await fetch(path, options)
  if (!res.ok) throw new Error(`${path} -> ${res.status}`)
  return res.json()
}

function fail() {
  error.value = t.value.loadFailed
}

let loadSeq = 0
async function load() {
  const seq = ++loadSeq
  try {
    const data = await api(`/api/parts?q=${encodeURIComponent(query.value)}`)
    if (seq !== loadSeq) return // a newer search already answered
    statuses.value = data.statuses
    parts.value = data.parts
    error.value = ''
  } catch {
    if (seq === loadSeq) fail()
  }
}

async function openCard(part) {
  try {
    selected.value = await api(`/api/parts/${part.code}`)
    bomView.value = null
    error.value = ''
  } catch {
    fail()
  }
}

async function advance(part) {
  try {
    const updated = await api(`/api/parts/${part.code}/advance`, { method: 'POST' })
    const i = parts.value.findIndex((p) => p.code === updated.code)
    if (i >= 0) parts.value[i] = updated
    if (selected.value?.code === updated.code) selected.value = updated
    message.value = t.value.became(updated.code, statusLabel(updated))
    justAdvanced.value = updated.code
    setTimeout(() => { if (justAdvanced.value === updated.code) justAdvanced.value = '' }, 900)
    error.value = ''
  } catch {
    fail()
  }
}

async function resetSample() {
  try {
    await api('/api/reset', { method: 'POST' })
    selected.value = null
    bomView.value = null
    await load()
    message.value = t.value.resetDone
  } catch {
    fail()
  }
}

async function openBom(part) {
  try {
    bomView.value = await api(`/api/bom/${part.code}`)
    selected.value = bomView.value.parent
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
const counts = computed(() =>
  t.value.statuses.map((label, i) =>
    t.value.count(label, parts.value.filter((p) => p.status === i).length),
  ),
)

function focusSearch() {
  statusFilter.value = null
  document.querySelector('[data-testid="search-input"]')?.focus()
}
function onKey(e) {
  if (e.key === 'Escape') { selected.value = null; bomView.value = null }
}
onMounted(() => {
  applyLang()
  load()
  window.addEventListener('keydown', onKey)
})
onUnmounted(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <main class="page">
    <header>
      <div class="head-row">
        <h1 class="lockup"><img class="logo" src="/logo.svg" alt="" /><span><strong>compact</strong>shelf</span></h1>
        <p class="lang-switch"><button :class="{ on: lang === 'ja' }" @click="setLang('ja')">日本語</button><button :class="{ on: lang === 'en' }" @click="setLang('en')">English</button></p>
      </div>
      <p class="lead">{{ t.lead }}</p>
      <p class="band" data-testid="status-band">
        {{ t.bandOk(rawCounts[0] + rawCounts[1], rawCounts[3]) }}
        <span class="band-sub">{{ t.showing(parts.length, counts.join(' / ')) }}</span>
      </p>
      <div class="tiles">
        <button class="tile" @click="focusSearch"><span>{{ t.tiles[0] }}</span><strong>{{ parts.length }}</strong></button>
        <button class="tile" :class="{ on: statusFilter === 'stopped' }" @click="statusFilter = 'stopped'"><span>{{ t.stopped }}</span><strong>{{ rawCounts[0] + rawCounts[1] }}</strong></button>
        <button class="tile" data-testid="reset-sample" @click="resetSample"><span>{{ t.tiles[2] }}</span><strong>↺</strong></button>
      </div>
    </header>

    <label class="search">
      <span>{{ t.searchLabel }}</span>
      <input
        v-model="query"
        data-testid="search-input"
        type="search"
        :placeholder="t.searchHint"
        @input="load"
      />
    </label>

    <p v-if="error" class="error" role="alert" data-testid="error">{{ error }}</p>
    <Transition name="fade"><p v-if="message" class="message" data-testid="message">{{ message }}</p></Transition>

    <ul class="legend" :aria-label="t.legend">
      <li v-for="(label, i) in t.statuses" :key="label">
        <span class="dot" :class="`s${i}`"></span>{{ label }}
      </li>
    </ul>

    <div class="work">
    <aside class="side">
      <h2>{{ t.status }}</h2>
      <button :class="{ on: statusFilter === null }" @click="statusFilter = null">{{ t.all }}<span class="badge">{{ parts.length }}</span></button>
      <button v-for="(label, i) in t.statuses" :key="label" :class="{ on: statusFilter === i }" @click="statusFilter = i">
        <span class="dot" :class="`s${i}`"></span>{{ label }}<span class="badge">{{ rawCounts[i] }}</span>
      </button>
    </aside>
    <TransitionGroup name="rows" tag="ul" class="list">
      <li v-for="(part, i) in visibleParts" :key="part.code" class="row" :class="{ pulse: justAdvanced === part.code }" :style="{ animationDelay: `${Math.min(i, 11) * 35}ms` }">
        <button class="row-main" :data-testid="`part-${part.code}`" @click="openCard(part)">
          <span class="code">{{ part.code }}</span>
          <span class="name">{{ partName(part) }}</span>
          <span class="meta">
            <span class="dot" :class="`s${part.status}`"></span>
            {{ statusLabel(part) }} ・ {{ t.shelf }} {{ part.location }} ・ {{ t.stock }} {{ part.qty }}
          </span>
        </button>
        <button
          class="advance"
          :data-testid="`advance-${part.code}`"
          :disabled="part.status >= statuses.length - 1"
          @click="advance(part)"
        >
          {{ t.advance }}
        </button>
      </li>
      <li v-if="visibleParts.length === 0" class="empty">{{ t.empty }}</li>
    </TransitionGroup>
    </div>

    <Transition name="fade"><div v-if="selected" class="backdrop" @click="selected = null; bomView = null"></div></Transition>
    <Transition name="drawer"><section v-if="selected" class="card drawer" data-testid="part-card">
      <div class="photo" aria-hidden="true">
        <svg viewBox="0 0 120 90" role="img">
          <rect x="1" y="1" width="118" height="88" fill="none" stroke="currentColor" />
          <circle cx="60" cy="38" r="16" fill="none" stroke="currentColor" />
          <path d="M14 78 L46 54 L68 68 L86 56 L106 78" fill="none" stroke="currentColor" />
        </svg>
        <span>{{ t.noPhoto }}</span>
      </div>
      <div class="card-body">
        <h2>{{ selected.code }}　{{ partName(selected) }}</h2>
        <p>
          {{ t.status }}：<span class="dot" :class="`s${selected.status}`"></span>
          <span data-testid="card-status">{{ statusLabel(selected) }}</span>
        </p>
        <p>{{ t.place }}：{{ t.shelf }} {{ selected.location }}　／　{{ t.stock }}：{{ selected.qty }}</p>
        <p v-if="partNote(selected)">{{ t.note }}：{{ partNote(selected) }}</p>
        <div class="card-actions">
          <button
            data-testid="card-advance"
            :disabled="selected.status >= statuses.length - 1"
            @click="advance(selected)"
          >
            {{ t.cardAdvance }}
          </button>
          <button data-testid="card-bom" @click="openBom(selected)">{{ t.children }}</button>
          <button @click="selected = null; bomView = null">{{ t.close }}</button>
        </div>

        <div v-if="bomView" class="bom" data-testid="bom-view">
          <h3>{{ t.bomTitle(bomView.parent.code) }}</h3>
          <p v-if="bomView.children.length === 0">{{ t.noChildren }}</p>
          <ul>
            <li v-for="child in bomView.children" :key="child.code">
              <button class="link" @click="openCard(child)">
                {{ child.code }}　{{ partName(child) }}
              </button>
              <span>× {{ child.qtyPerParent }}（{{ t.shelf }} {{ child.location }}、{{ statusLabel(child) }}）</span>
            </li>
          </ul>
        </div>
      </div>
    </section></Transition>

    <footer>
      <p>{{ t.footer }}</p>
      <p class="foot-row">
        <span>© 2026 Studio Tico</span>
        <a href="https://studiotico.com/">studiotico.com</a>
        <a class="gh" href="https://github.com/studiotico" aria-label="GitHub @studiotico"><img src="/github.svg" alt="" /></a>
      </p>
    </footer>
  </main>
</template>
