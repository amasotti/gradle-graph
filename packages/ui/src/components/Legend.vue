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
  <footer
    class="flex items-center gap-1 border-t border-slate-200 bg-white px-4 py-1.5 text-xs text-slate-600 shrink-0"
  >
    <span class="text-slate-400 mr-1 text-[10px] uppercase tracking-wide">Filter</span>

    <button
      v-for="chip in chips"
      :key="chip.key ?? 'null'"
      type="button"
      :class="[
        'flex items-center gap-1.5 px-2 py-1 rounded transition-colors',
        typeFilter === chip.key
          ? 'bg-slate-800 text-white'
          : 'hover:bg-slate-100 text-slate-600',
      ]"
      :title="typeFilter === chip.key ? 'Clear filter' : `Show only: ${chip.label}`"
      @click="toggleTypeFilter(chip.key)"
    >
      <span
        :class="['inline-block w-3 h-3', chip.dot, chip.ring ?? '', chip.border ?? 'rounded-full']"
      />
      {{ chip.label }}
      <span v-if="chip.key === 'outdated' && outdatedCount > 0" class="text-yellow-500 font-medium">
        ({{ outdatedCount }})
      </span>
    </button>

    <span class="ml-auto text-slate-400">size = in-degree</span>
  </footer>
</template>
