import type { CytoscapeGraph, GraphNode, NodeId } from '@gradle-graph/shared'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { fetchGraph, fetchNode } from '../api/client'

export const useGraphStore = defineStore('graph', () => {
  const graph = ref<CytoscapeGraph | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)

  const selectedId = ref<NodeId | null>(null)
  const selectedNode = ref<GraphNode | null>(null)
  const selectedLoading = ref(false)
  const selectedError = ref<string | null>(null)

  const configurations = computed<string[]>(() => graph.value?.meta.configurations ?? [])
  const nodeCount = computed(() => graph.value?.elements.nodes.length ?? 0)
  const edgeCount = computed(() => graph.value?.elements.edges.length ?? 0)
  const conflictCount = computed(
    () => graph.value?.elements.nodes.filter((n) => n.data.hasConflict).length ?? 0
  )

  async function load(): Promise<void> {
    loading.value = true
    error.value = null
    try {
      graph.value = await fetchGraph()
    } catch (err) {
      error.value = (err as Error).message
    } finally {
      loading.value = false
    }
  }

  async function selectNode(id: NodeId | null): Promise<void> {
    selectedId.value = id
    selectedNode.value = null
    selectedError.value = null
    if (id === null) return
    selectedLoading.value = true
    try {
      selectedNode.value = await fetchNode(id)
    } catch (err) {
      selectedError.value = (err as Error).message
    } finally {
      selectedLoading.value = false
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
    configurations,
    nodeCount,
    edgeCount,
    conflictCount,
    load,
    selectNode,
  }
})
