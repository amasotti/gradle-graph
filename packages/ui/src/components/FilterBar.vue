<script setup lang="ts">
import { useFilters } from '../composables/useFilters'
import { useGraphStore } from '../stores/graph'

const store = useGraphStore()
const { activeConfig, search } = useFilters()
</script>

<template>
  <header
    class="flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-2 shrink-0"
  >
    <h1 class="text-sm font-semibold text-slate-700 mr-4">
      {{ store.graph?.meta.projectName ?? 'gradle-graph' }}
    </h1>

    <label class="text-xs text-slate-500 flex items-center gap-2">
      Configuration
      <select
        v-model="activeConfig"
        class="text-sm border border-slate-300 rounded px-2 py-1 bg-white"
        data-testid="config-select"
      >
        <option v-for="c in store.configurations" :key="c" :value="c">{{ c }}</option>
      </select>
    </label>

    <input
      v-model="search"
      type="search"
      placeholder="Search group:artifact…"
      class="text-sm border border-slate-300 rounded px-2 py-1 bg-white w-72"
      data-testid="search"
    />

    <span class="ml-auto text-xs text-slate-500">
      {{ store.nodeCount }} nodes · {{ store.edgeCount }} edges
      <span v-if="store.conflictCount > 0" class="text-orange-600">
        · {{ store.conflictCount }} conflict{{ store.conflictCount === 1 ? '' : 's' }}
      </span>
    </span>
  </header>
</template>
