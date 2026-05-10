<script setup lang="ts">
import { useFilters } from '../composables/useFilters'
import { useGraphStore } from '../stores/graph'

const store = useGraphStore()
const { activeConfig, search } = useFilters()
</script>

<template>
  <header class="control-bar">
    <div class="control-bar__identity">
      <p class="control-bar__eyebrow">graph observatory</p>
      <h1 class="control-bar__title">
        {{ store.graph?.meta.projectName ?? 'gradle-graph' }}
      </h1>
    </div>

    <div class="control-bar__status" aria-label="Graph status">
      <span class="control-bar__status-pill">
        {{ store.nodeCount }} nodes
      </span>
      <span class="control-bar__status-pill">
        {{ store.edgeCount }} edges
      </span>
      <span
        v-if="store.conflictCount > 0"
        class="control-bar__status-pill control-bar__status-pill--warning"
      >
        {{ store.conflictCount }} conflict{{ store.conflictCount === 1 ? '' : 's' }}
      </span>
    </div>

    <label class="control-bar__field">
      <span class="control-bar__field-label">Configuration</span>
      <select
        v-model="activeConfig"
        class="control-bar__select"
        data-testid="config-select"
      >
        <option v-for="c in store.configurations" :key="c" :value="c">{{ c }}</option>
      </select>
    </label>

    <label class="control-bar__field control-bar__field--search">
      <span class="control-bar__field-label">Search</span>
      <input
        v-model="search"
        type="search"
        placeholder="Search packages by name or substring"
        class="control-bar__input"
        data-testid="search"
      />
    </label>
  </header>
</template>
