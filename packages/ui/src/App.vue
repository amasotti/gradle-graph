<script setup lang="ts">
import DetailPanel from './components/DetailPanel.vue'
import FilterBar from './components/FilterBar.vue'
import GraphCanvas from './components/GraphCanvas.vue'
import Legend from './components/Legend.vue'
import { useGraphData } from './composables/useGraphData'

useGraphData()
</script>

<template>
  <div class="h-full flex flex-col">
    <FilterBar />
    <main class="flex-1 flex min-h-0">
      <div class="flex-1 min-w-0">
        <GraphCanvas />
      </div>
      <DetailPanel />
    </main>
    <Legend />
  </div>
</template>
