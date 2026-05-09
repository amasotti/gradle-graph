<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { type LayoutName, useCytoscape } from '../composables/useCytoscape'
import { useFilters } from '../composables/useFilters'
import { useGraphStore } from '../stores/graph'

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
  <div class="relative h-full w-full">
    <div
      v-if="store.loading"
      class="absolute inset-0 flex items-center justify-center text-slate-500 z-10 pointer-events-none"
    >
      Loading graph…
    </div>
    <div
      v-else-if="store.error"
      class="absolute inset-0 flex items-center justify-center text-red-600 z-10"
    >
      Error: {{ store.error }}
    </div>
    <div
      v-else-if="store.nodeCount === 0"
      class="absolute inset-0 flex items-center justify-center text-slate-500 z-10"
    >
      No dependencies found.
    </div>
    <div
      v-if="store.graph !== null && store.nodeCount > 0"
      class="absolute top-2 right-2 z-20 flex items-center gap-1 bg-white/90 border border-slate-200 rounded shadow-sm p-1 text-xs"
    >
      <button
        v-for="opt in (['fcose', 'concentric', 'breadthfirst'] as const)"
        :key="opt"
        type="button"
        :class="[
          'px-2 py-1 rounded',
          currentLayout === opt
            ? 'bg-blue-600 text-white'
            : 'text-slate-600 hover:bg-slate-100',
        ]"
        :title="opt === 'fcose' ? 'Force-directed' : opt === 'concentric' ? 'Rings by depth' : 'Tree (top → bottom)'"
        @click="pickLayout(opt)"
      >
        {{ opt === 'fcose' ? 'Force' : opt === 'concentric' ? 'Rings' : 'Tree' }}
      </button>
      <span class="w-px h-4 bg-slate-200 mx-1"></span>
      <button
        type="button"
        class="px-2 py-1 rounded text-slate-600 hover:bg-slate-100"
        title="Re-run current layout"
        @click="runLayout()"
      >
        ↻ Re-layout
      </button>
    </div>
    <div ref="container" class="h-full w-full" />
  </div>
</template>
