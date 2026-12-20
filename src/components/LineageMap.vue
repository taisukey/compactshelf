<script setup lang="ts">
// The lineage map overlay: the whole BOM family as a small tree.
// Geometry (trees, paths, height) is computed by the parent; this
// component only draws it and reports which part was chosen.
import type { Edge, Part } from '../types.ts'

export interface ChartNode {
  part: Part
  x: number
  y: number
  w: number
  h: number
  cy: number
}
export interface ChartKid extends ChartNode {
  edge: Edge
}
export interface ChartTree {
  root: ChartNode
  kids: ChartKid[]
  paths: string[]
  box: { y: number; h: number }
}

defineProps<{
  trees: ChartTree[]
  height: number
  orphans: Part[]
  title: string
  closeLabel: string
  orphanLabel: string
  nodeFill: (status: number) => string
  chartName: (part: Part, max: number) => string
}>()
const emit = defineEmits<{ open: [part: Part]; close: [] }>()
</script>

<template>
  <div class="backdrop" @click.self="emit('close')">
    <section class="card map-card" role="dialog" aria-modal="true" :aria-label="title" data-testid="lineage-map">
      <h2>{{ title }}</h2>
      <div class="chart-wrap"><svg class="chart" :viewBox="`0 0 640 ${height}`" data-testid="lineage-chart">
        <g v-for="tree in trees" :key="tree.root.part.code">
          <path v-for="(d, i) in tree.paths" :key="i" :d="d" class="edge" />
          <text v-for="(k, i) in tree.kids" :key="'q' + i" :x="300" :y="k.cy - 6" class="qty-t">×{{ k.edge.qty }}</text>
          <g class="node" tabindex="0" role="button" :aria-label="tree.root.part.code" @click="emit('open', tree.root.part)" @keydown.enter.prevent="emit('open', tree.root.part)" @keydown.space.prevent="emit('open', tree.root.part)">
            <rect :x="tree.root.x" :y="tree.root.y" :width="tree.root.w" :height="tree.root.h" rx="6" />
            <circle :cx="tree.root.x + 16" :cy="tree.root.cy" r="5" :fill="nodeFill(tree.root.part.status)" />
            <text :x="tree.root.x + 28" :y="tree.root.cy - 2" class="code-t">{{ tree.root.part.code }}</text>
            <text :x="tree.root.x + 28" :y="tree.root.cy + 14" class="name-t">{{ chartName(tree.root.part, 30) }}</text>
          </g>
          <g v-for="k in tree.kids" :key="k.part.code" class="node" tabindex="0" role="button" :aria-label="k.part.code" @click="emit('open', k.part)" @keydown.enter.prevent="emit('open', k.part)" @keydown.space.prevent="emit('open', k.part)">
            <rect :x="k.x" :y="k.y" :width="k.w" :height="k.h" rx="6" />
            <circle :cx="k.x + 16" :cy="k.cy" r="5" :fill="nodeFill(k.part.status)" />
            <text :x="k.x + 28" :y="k.cy - 2" class="code-t">{{ k.part.code }}</text>
            <text :x="k.x + 28" :y="k.cy + 14" class="name-t">{{ chartName(k.part, 38) }}</text>
          </g>
        </g>
      </svg></div>
      <p v-if="orphans.length" class="map-orphans" data-testid="map-orphans">{{ orphanLabel }}：
        <button v-for="p in orphans" :key="p.code" class="rel-jump" @click="emit('open', p)">{{ p.code }}</button>
      </p>
      <div class="card-actions"><button @click="emit('close')">{{ closeLabel }}</button><span class="map-links"><a href="https://github.com/taisukey/keifu" target="_blank" rel="noopener">keifu (GitHub)</a><a href="https://taisukey.github.io/keifu/" target="_blank" rel="noopener">keifu (Pages)</a></span></div>
    </section>
  </div>
</template>
