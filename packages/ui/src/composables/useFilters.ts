import type { CytoscapeNode } from '@gradle-graph/shared'
import { computed } from 'vue'
import { useGraphStore } from '../stores/graph'

export type TypeFilter = 'module' | 'direct' | 'transitive' | 'conflict' | 'outdated' | null

export function useFilters() {
  const store = useGraphStore()

  const activeConfig = computed<string | null>({
    get: () => store.activeConfig,
    set: (v) => {
      store.activeConfig = v
    },
  })

  const search = computed<string>({
    get: () => store.search,
    set: (v) => {
      store.search = v
    },
  })

  const typeFilter = computed<TypeFilter>({
    get: () => store.typeFilter,
    set: (v) => {
      store.typeFilter = v
    },
  })

  function toggleTypeFilter(f: TypeFilter): void {
    store.typeFilter = store.typeFilter === f ? null : f
  }

  function nodeMatchesType(node: CytoscapeNode): boolean {
    switch (store.typeFilter) {
      case 'module':
        return node.data.isModule
      case 'direct':
        return node.data.depth === 1 && !node.data.isModule
      case 'transitive':
        return node.data.depth > 1 && !node.data.isModule
      case 'conflict':
        return node.data.hasConflict
      case 'outdated':
        return node.data.isOutdated
      default:
        return true
    }
  }

  function nodeVisible(node: CytoscapeNode): boolean {
    const cfg = activeConfig.value
    if (cfg !== null && !node.data.configurations.includes(cfg)) return false
    const q = store.search.trim().toLowerCase()
    if (q.length > 0) {
      const hay = `${node.data.group}:${node.data.artifact}`.toLowerCase()
      if (!hay.includes(q)) return false
    }
    if (!nodeMatchesType(node)) return false
    return true
  }

  const visibleIds = computed<Set<string>>(() => {
    const ids = new Set<string>()
    const nodes = store.graph?.elements.nodes ?? []
    for (const n of nodes) {
      if (nodeVisible(n)) ids.add(n.data.id)
    }
    return ids
  })

  return { activeConfig, search, typeFilter, toggleTypeFilter, nodeVisible, visibleIds }
}
