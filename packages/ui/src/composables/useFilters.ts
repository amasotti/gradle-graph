import type { CytoscapeNode } from '@gradle-graph/shared'
import { computed, ref } from 'vue'
import { useGraphStore } from '../stores/graph'

export type TypeFilter = 'module' | 'direct' | 'transitive' | 'conflict' | 'outdated' | null

const _activeConfig = ref<string | null>(null)
const _search = ref('')
const _typeFilter = ref<TypeFilter>(null)

export function useFilters() {
  const store = useGraphStore()

  const activeConfig = computed<string | null>({
    get: () => {
      if (_activeConfig.value !== null) return _activeConfig.value
      return store.configurations[0] ?? null
    },
    set: (v) => {
      _activeConfig.value = v
    },
  })

  const search = computed<string>({
    get: () => _search.value,
    set: (v) => {
      _search.value = v
    },
  })

  const typeFilter = computed<TypeFilter>({
    get: () => _typeFilter.value,
    set: (v) => {
      _typeFilter.value = v
    },
  })

  function toggleTypeFilter(f: TypeFilter): void {
    _typeFilter.value = _typeFilter.value === f ? null : f
  }

  function nodeMatchesType(node: CytoscapeNode): boolean {
    switch (_typeFilter.value) {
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
    const q = _search.value.trim().toLowerCase()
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
