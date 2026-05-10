<script setup lang="ts">
import { computed } from 'vue'
import { type TypeFilter, useFilters } from '../composables/useFilters'
import { useGraphStore } from '../stores/graph'

const store = useGraphStore()
const { typeFilter, toggleTypeFilter } = useFilters()

const outdatedCount = computed(
  () => store.graph?.elements.nodes.filter((n) => n.data.isOutdated).length ?? 0
)

interface Chip {
  key: TypeFilter
  label: string
  dot: string
  ring?: string
  border?: string
}

const chips: Chip[] = [
  { key: 'module', label: 'module', dot: 'bg-teal-500', border: 'rounded-sm' },
  { key: 'direct', label: 'direct dep', dot: 'bg-blue-600' },
  { key: 'transitive', label: 'transitive', dot: 'bg-slate-400' },
  {
    key: 'conflict',
    label: 'version conflict',
    dot: 'bg-slate-400',
    ring: 'ring-2 ring-orange-500',
  },
  {
    key: 'outdated',
    label: 'outdated',
    dot: 'bg-slate-400',
    ring: 'ring-2 ring-yellow-400 ring-dashed',
  },
]
</script>

<template>
  <aside class="legend-cluster">
    <div class="legend-cluster__label">Scope</div>

    <button
      v-for="chip in chips"
      :key="chip.key ?? 'null'"
      type="button"
      :class="[
        'legend-cluster__chip',
        typeFilter === chip.key
          ? 'legend-cluster__chip legend-cluster__chip--active'
          : 'legend-cluster__chip legend-cluster__chip--idle',
      ]"
      :title="typeFilter === chip.key ? 'Clear filter' : `Show only: ${chip.label}`"
      @click="toggleTypeFilter(chip.key)"
    >
      <span
        :class="[
          'legend-cluster__dot',
          chip.dot,
          chip.ring ?? '',
          chip.border ?? 'rounded-full',
        ]"
      />
      {{ chip.label }}
      <span
        v-if="chip.key === 'outdated' && outdatedCount > 0"
        class="legend-cluster__count"
      >
        ({{ outdatedCount }})
      </span>
    </button>

    <span class="legend-cluster__hint">size = in-degree</span>
  </aside>
</template>
