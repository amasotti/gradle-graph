import type { CytoscapeGraph, GraphNode, NodeId } from '@gradle-graph/shared'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { fetchGraph, fetchNode } from '../api/client'
import type { TypeFilter } from '../composables/useFilters'

export const useGraphStore = defineStore('graph', () => {
  const graph = ref<CytoscapeGraph | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)

  const selectedId = ref<NodeId | null>(null)
  const selectedNode = ref<GraphNode | null>(null)
  const selectedLoading = ref(false)
  const selectedError = ref<string | null>(null)
  const activeConfig = ref<string | null>(null)
  const search = ref('')
  const typeFilter = ref<TypeFilter>(null)
  let selectionRequestId = 0

  const configurations = computed<string[]>(() => graph.value?.meta.configurations ?? [])
  const nodeCount = computed(() => graph.value?.elements.nodes.length ?? 0)
  const edgeCount = computed(() => graph.value?.elements.edges.length ?? 0)
  const conflictCount = computed(
    () => graph.value?.elements.nodes.filter((n) => n.data.hasConflict).length ?? 0
  )

  function normalizeActiveConfig(): void {
    const available = configurations.value
    if (available.length === 0) {
      activeConfig.value = null
      return
    }
    if (activeConfig.value === null || !available.includes(activeConfig.value)) {
      activeConfig.value = available[0] ?? null
    }
  }

  async function load(): Promise<void> {
    loading.value = true
    error.value = null
    try {
      graph.value = await fetchGraph()
      normalizeActiveConfig()
    } catch (err) {
      error.value = (err as Error).message
    } finally {
      loading.value = false
    }
  }

  async function selectNode(id: NodeId | null): Promise<void> {
    const requestId = ++selectionRequestId
    selectedId.value = id
    selectedNode.value = null
    selectedError.value = null
    if (id === null) {
      selectedLoading.value = false
      return
    }
    selectedLoading.value = true
    try {
      const node = await fetchNode(id)
      if (requestId === selectionRequestId && selectedId.value === id) {
        selectedNode.value = node
      }
    } catch (err) {
      if (requestId === selectionRequestId && selectedId.value === id) {
        selectedError.value = (err as Error).message
      }
    } finally {
      if (requestId === selectionRequestId) {
        selectedLoading.value = false
      }
    }
  }

  return {
    graph,
    loading,
    error,
    selectedId,
    selectedNode,
    selectedLoading,
    selectedError,
    activeConfig,
    search,
    typeFilter,
    configurations,
    nodeCount,
    edgeCount,
    conflictCount,
    load,
    selectNode,
  }
})
