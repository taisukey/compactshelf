<script setup lang="ts">
// The rack elevation overlay: every shelf face-on, level by level.
// The rack layout is computed by the parent; this component only
// draws it and reports which part chip was chosen.
import type { Part } from '../types.ts'

export interface RackLevel {
  lv: number
  cells: Part[][]
}
export interface RackView {
  loc: string
  zone: string
  levels: RackLevel[]
}

defineProps<{
  racks: RackView[]
  title: string
  closeLabel: string
  heightLabel: (part: Part) => string
}>()
const emit = defineEmits<{ open: [part: Part]; close: [] }>()
</script>

<template>
  <div class="backdrop" @click.self="emit('close')">
    <section class="card map-card" role="dialog" aria-modal="true" :aria-label="title" data-testid="elevation">
      <h2>{{ title }}</h2>
      <div class="racks">
        <div v-for="r in racks" :key="r.loc" class="rack">
          <div class="rack-head"><img v-if="['A', 'B', 'C', 'D', 'E'].includes(r.zone)" :src="`/racks/${r.zone}.jpg`" alt="" /><strong>{{ r.loc }}</strong></div>
          <div v-for="row in r.levels" :key="row.lv" class="rack-row">
            <span class="rack-lv">{{ row.lv }}</span>
            <span v-for="(cell, ci) in row.cells" :key="ci" class="rack-cell">
              <button v-for="p in cell" :key="p.code" class="rack-chip" @click="emit('open', p)"><span class="dot" :class="`s${p.status}`"></span>{{ p.code }}<span class="rack-h">{{ heightLabel(p) }}</span></button>
            </span>
          </div>
        </div>
      </div>
      <div class="card-actions"><button @click="emit('close')">{{ closeLabel }}</button></div>
    </section>
  </div>
</template>
