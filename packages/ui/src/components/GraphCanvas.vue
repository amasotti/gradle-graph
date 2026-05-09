<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useCytoscape } from '../composables/useCytoscape'
import { useFilters } from '../composables/useFilters'
import { useGraphStore } from '../stores/graph'

const store = useGraphStore()
const { visibleIds } = useFilters()
const container = ref<HTMLDivElement | null>(null)

const graphRef = computed(() => store.graph)

const { select } = useCytoscape({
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
    <div ref="container" class="h-full w-full" />
  </div>
</template>
