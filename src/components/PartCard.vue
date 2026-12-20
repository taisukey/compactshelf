<script setup lang="ts">
// One part as a card in the grid: photo, code/name, the mini-table
// (status / shelf / stock / relation) and the quiet advance button.
// State stays with the parent; this only renders and reports taps.
import type { Part } from '../types.ts'

export interface CardLabels {
  statusH: string
  shelf: string
  stock: string
  relH: string
  relParent: string
  relChild: string
  kitOk: string
  kitWait: string
  kitUnit: string
  advance: string
}
export interface KitState {
  total: number
  left: number
}

defineProps<{
  part: Part
  index: number
  pulse: boolean
  kbd: boolean
  labels: CardLabels
  maxStatus: number
  partName: (part: Part) => string
  statusLabel: (part: Part) => string
  fullLoc: (part: Part) => string
  parents: string[]
  childCount: number
  kit: KitState | null
}>()
const emit = defineEmits<{ open: [part: Part]; openParent: [code: string]; advance: [part: Part] }>()
</script>

<template>
  <li class="row" :class="{ pulse, kbd }" :style="{ animationDelay: `${Math.min(index, 11) * 35}ms` }">
    <img class="thumb" :src="`/parts/${part.code}.jpg`" alt="" loading="lazy" />
    <button class="row-main" :data-testid="`part-${part.code}`" @click="emit('open', part)">
      <span class="code">{{ part.code }}</span>
      <span class="name">{{ partName(part) }}</span>
    </button>
    <div class="row-foot">
      <span class="meta-table">
        <span class="mt-row"><span class="mt-k">{{ labels.statusH }}</span><span class="mt-v"><span class="dot" :class="`s${part.status}`"></span>{{ statusLabel(part) }}</span></span>
        <span class="mt-row"><span class="mt-k">{{ labels.shelf }}</span><span class="mt-v">{{ fullLoc(part) }}</span></span>
        <span class="mt-row"><span class="mt-k">{{ labels.stock }}</span><span class="mt-v">{{ part.qty }}</span></span>
        <span class="mt-row" v-if="childCount || parents.length"><span class="mt-k">{{ labels.relH }}</span><span class="mt-v"><button v-if="parents.length" class="rel-jump" @click="emit('openParent', parents[0])">{{ labels.relParent }} {{ parents[0] }} →</button><span v-else-if="childCount">{{ labels.relChild }} {{ childCount }}<span v-if="kit" class="kit" :class="{ ok: kit.left === 0 }">{{ kit.left === 0 ? labels.kitOk : labels.kitWait + kit.left + labels.kitUnit }}</span></span></span></span>
      </span>
      <button
        class="advance"
        :data-testid="`advance-${part.code}`"
        :disabled="part.status >= maxStatus"
        @click="emit('advance', part)"
      >
        {{ labels.advance }} →
      </button>
    </div>
  </li>
</template>
