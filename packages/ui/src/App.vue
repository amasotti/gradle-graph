<script setup lang="ts">
import DetailPanel from './components/DetailPanel.vue'
import FilterBar from './components/FilterBar.vue'
import GraphCanvas from './components/GraphCanvas.vue'
import Legend from './components/Legend.vue'
import { useGraphData } from './composables/useGraphData'

useGraphData()
</script>

<template>
  <div class="app-shell">
    <div class="app-shell__backdrop" aria-hidden="true" />
    <FilterBar />
    <main class="app-shell__main">
      <div class="app-shell__graph-stage">
        <GraphCanvas />
        <Legend />
      </div>
      <DetailPanel />
    </main>
  </div>
</template>
