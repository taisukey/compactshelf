<script setup>
import { ref, computed, onMounted } from 'vue'

const query = ref('')
const statuses = ref([])
const parts = ref([])
const selected = ref(null) // part card currently open
const bomView = ref(null) // { parent, children } when BOM is open
const message = ref('')

async function load() {
  const res = await fetch(`/api/parts?q=${encodeURIComponent(query.value)}`)
  const data = await res.json()
  statuses.value = data.statuses
  parts.value = data.parts
}

async function openCard(part) {
  const res = await fetch(`/api/parts/${part.code}`)
  selected.value = await res.json()
  bomView.value = null
}

async function advance(part) {
  const res = await fetch(`/api/parts/${part.code}/advance`, { method: 'POST' })
  const updated = await res.json()
  const i = parts.value.findIndex((p) => p.code === updated.code)
  if (i >= 0) parts.value[i] = updated
  if (selected.value?.code === updated.code) selected.value = updated
  message.value = `${updated.code} は「${updated.statusLabel}」になりました`
}

async function resetSample() {
  await fetch('/api/reset', { method: 'POST' })
  selected.value = null
  bomView.value = null
  await load()
  message.value = '見本を最初の状態に戻しました'
}

async function openBom(part) {
  const res = await fetch(`/api/bom/${part.code}`)
  bomView.value = await res.json()
  selected.value = bomView.value.parent
}

const counts = computed(() =>
  statuses.value.map(
    (label, i) => `${label} ${parts.value.filter((p) => p.status === i).length}件`,
  ),
)

onMounted(load)
</script>

<template>
  <main class="page">
    <header>
      <div class="head-row">
        <h1 class="lockup"><img class="logo" src="/logo.svg" alt="" /><span><strong>compact</strong>shelf</span></h1>
        <a class="studio" href="https://studiotico.com/">Studio Tico の仕事見本</a>
      </div>
      <p class="lead">部品の小さな棚です。探して、状態を見て、次へ進めます。</p>
      <p class="band" data-testid="status-band">
        いま {{ parts.length }}件を表示しています（{{ counts.join(' / ') }}）
        <button class="reset" data-testid="reset-sample" @click="resetSample">見本を最初に戻す</button>
      </p>
    </header>

    <label class="search">
      <span>部品コードか名前で探す</span>
      <input
        v-model="query"
        data-testid="search-input"
        type="search"
        placeholder="例：SEN、センサー"
        @input="load"
      />
    </label>

    <p v-if="message" class="message" data-testid="message">{{ message }}</p>

    <ul class="legend" aria-label="状態の色の意味">
      <li v-for="(label, i) in statuses" :key="label">
        <span class="dot" :class="`s${i}`"></span>{{ label }}
      </li>
    </ul>

    <ul class="list">
      <li v-for="part in parts" :key="part.code" class="row">
        <button class="row-main" :data-testid="`part-${part.code}`" @click="openCard(part)">
          <span class="code">{{ part.code }}</span>
          <span class="name">{{ part.name }}</span>
          <span class="meta">
            <span class="dot" :class="`s${part.status}`"></span>
            {{ part.statusLabel }} ・ 棚 {{ part.location }} ・ 在庫 {{ part.qty }}
          </span>
        </button>
        <button
          class="advance"
          :data-testid="`advance-${part.code}`"
          :disabled="part.status >= statuses.length - 1"
          @click="advance(part)"
        >
          次へ進める
        </button>
      </li>
      <li v-if="parts.length === 0" class="empty">見つかりませんでした。言葉を変えてみてください。</li>
    </ul>

    <section v-if="selected" class="card" data-testid="part-card">
      <div class="photo" aria-hidden="true">
        <svg viewBox="0 0 120 90" role="img">
          <rect x="1" y="1" width="118" height="88" fill="none" stroke="currentColor" />
          <circle cx="60" cy="38" r="16" fill="none" stroke="currentColor" />
          <path d="M14 78 L46 54 L68 68 L86 56 L106 78" fill="none" stroke="currentColor" />
        </svg>
        <span>写真はまだありません</span>
      </div>
      <div class="card-body">
        <h2>{{ selected.code }}　{{ selected.name }}</h2>
        <p>
          状態：<span class="dot" :class="`s${selected.status}`"></span>
          <span data-testid="card-status">{{ selected.statusLabel }}</span>
        </p>
        <p>置き場所：棚 {{ selected.location }}　／　在庫：{{ selected.qty }}</p>
        <p v-if="selected.note">メモ：{{ selected.note }}</p>
        <div class="card-actions">
          <button
            data-testid="card-advance"
            :disabled="selected.status >= statuses.length - 1"
            @click="advance(selected)"
          >
            状態を次へ進める
          </button>
          <button data-testid="card-bom" @click="openBom(selected)">子部品を見る</button>
          <button @click="selected = null; bomView = null">閉じる</button>
        </div>

        <div v-if="bomView" class="bom" data-testid="bom-view">
          <h3>{{ bomView.parent.code }} の子部品（1段目）</h3>
          <p v-if="bomView.children.length === 0">子部品はありません。</p>
          <ul>
            <li v-for="child in bomView.children" :key="child.code">
              <button class="link" @click="openCard(child)">
                {{ child.code }}　{{ child.name }}
              </button>
              <span>× {{ child.qtyPerParent }}（棚 {{ child.location }}、{{ child.statusLabel }}）</span>
            </li>
          </ul>
        </div>
      </div>
    </section>

    <footer>
      <p>これは仕事の見本として作った簡易版です。部品はすべて作り話で、実在のデータは入っていません。</p>
      <p class="foot-row">
        <span>© 2026 Studio Tico</span>
        <a href="https://studiotico.com/">studiotico.com</a>
        <a href="https://github.com/studiotico">GitHub @studiotico</a>
        <a href="https://x.com/StudioTico">X @StudioTico</a>
      </p>
    </footer>
  </main>
</template>
