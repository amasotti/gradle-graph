import type { CytoscapeNode } from '@gradle-graph/shared'
import { computed, ref } from 'vue'
import { useGraphStore } from '../stores/graph'

const _activeConfig = ref<string | null>(null)
const _search = ref('')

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

  function nodeVisible(node: CytoscapeNode): boolean {
    const cfg = activeConfig.value
    if (cfg !== null && !node.data.configurations.includes(cfg)) return false
    const q = _search.value.trim().toLowerCase()
    if (q.length > 0) {
      const hay = `${node.data.group}:${node.data.artifact}`.toLowerCase()
      if (!hay.includes(q)) return false
    }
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

  return { activeConfig, search, nodeVisible, visibleIds }
}
