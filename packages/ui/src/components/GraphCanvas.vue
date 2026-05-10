<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { type LayoutName, useCytoscape } from '../composables/useCytoscape'
import { useFilters } from '../composables/useFilters'
import { useGraphStore } from '../stores/graph'

const layouts = ['fcose', 'concentric', 'breadthfirst'] as const
const store = useGraphStore()
const { visibleIds } = useFilters()
const container = ref<HTMLDivElement | null>(null)

const graphRef = computed(() => store.graph)

const { select, runLayout, currentLayout } = useCytoscape({
  container,
  graph: graphRef,
  visibleIds,
  onSelect: (id) => {
    void store.selectNode(id)
  },
})

watch(
  () => store.selectedId,
  (id) => select(id)
)

function pickLayout(name: LayoutName): void {
  runLayout(name)
}
</script>

<template>
  <div class="graph-canvas">
    <div
      v-if="store.loading"
      class="graph-canvas__state pointer-events-none"
    >
      Loading graph…
    </div>
    <div
      v-else-if="store.error"
      class="graph-canvas__state graph-canvas__state--error"
    >
      Error: {{ store.error }}
    </div>
    <div
      v-else-if="store.nodeCount === 0"
      class="graph-canvas__state"
    >
      No dependencies found.
    </div>
    <div
      v-if="store.graph !== null && store.nodeCount > 0"
      class="graph-canvas__overlay"
    >
      <button
        v-for="opt in layouts"
        :key="opt"
        type="button"
        :class="[
          'graph-canvas__overlay-button',
          currentLayout === opt
            ? 'graph-canvas__overlay-button--active'
            : 'graph-canvas__overlay-button--idle',
        ]"
        :title="opt === 'fcose' ? 'Force-directed' : opt === 'concentric' ? 'Rings by depth' : 'Tree (top → bottom)'"
        @click="pickLayout(opt)"
      >
        {{ opt === 'fcose' ? 'Force' : opt === 'concentric' ? 'Rings' : 'Tree' }}
      </button>
      <span class="graph-canvas__overlay-separator"></span>
      <button
        type="button"
        class="graph-canvas__overlay-button graph-canvas__overlay-button--idle"
        title="Re-run current layout"
        @click="runLayout()"
      >
        ↻ Re-layout
      </button>
    </div>
    <div ref="container" class="graph-canvas__surface" />
  </div>
</template>
