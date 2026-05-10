<script setup lang="ts">
import type { GraphNode, NodeMetadata } from '@gradle-graph/shared'
import { computed } from 'vue'
import { useGraphStore } from '../stores/graph'

const store = useGraphStore()

const node = computed<GraphNode | null>(() => store.selectedNode)

function metaOf(n: GraphNode | null): NodeMetadata | null {
  if (n === null) return null
  const m = n.metadata
  if ('status' in m) return null
  return m
}

const meta = computed(() => metaOf(node.value))

const inDegree = computed<number | null>(() => {
  const id = node.value?.id
  const edges = store.graph?.elements.edges
  if (id === undefined || edges === undefined) return null
  let n = 0
  for (const e of edges) if (e.data.target === id) n++
  return n
})

function fmtDate(s?: string): string {
  if (s === undefined) return ''
  const d = new Date(s)
  if (Number.isNaN(d.getTime())) return s
  return d.toISOString().slice(0, 10)
}
</script>

<template>
  <aside class="h-full w-80 shrink-0 border-l border-slate-200 bg-white p-4 overflow-y-auto">
    <div v-if="store.selectedLoading" class="text-slate-500 text-sm">Loading…</div>
    <div v-else-if="store.selectedError" class="text-red-600 text-sm">
      {{ store.selectedError }}
    </div>

    <div v-else-if="node === null" class="space-y-3">
      <h2 class="text-lg font-semibold">{{ store.graph?.meta.projectName ?? 'Project' }}</h2>
      <dl class="text-sm grid grid-cols-2 gap-y-1">
        <dt class="text-slate-500">Nodes</dt>
        <dd>{{ store.nodeCount }}</dd>
        <dt class="text-slate-500">Edges</dt>
        <dd>{{ store.edgeCount }}</dd>
        <dt class="text-slate-500">Conflicts</dt>
        <dd>{{ store.conflictCount }}</dd>
        <dt class="text-slate-500">Configurations</dt>
        <dd>{{ store.configurations.join(', ') || '—' }}</dd>
      </dl>
      <p class="text-xs text-slate-500 pt-4">Click a node to inspect.</p>
    </div>

    <div v-else class="space-y-3">
      <header>
        <h2 class="text-lg font-semibold break-words">{{ node.artifact }}</h2>
        <p class="text-xs text-slate-500 break-all">{{ node.group }}</p>
        <div class="flex items-center gap-2 mt-1 text-sm">
          <span>{{ node.selectedVersion }}</span>
          <span
            v-if="node.latestVersion && node.latestVersion !== node.selectedVersion"
            class="inline-flex items-center gap-1 text-xs bg-yellow-50 border border-yellow-300 text-yellow-800 rounded px-1.5 py-0.5"
          >
            ↑ {{ node.latestVersion }} available
          </span>
          <span
            v-else-if="node.latestVersion"
            class="inline-flex items-center gap-1 text-xs bg-green-50 border border-green-200 text-green-700 rounded px-1.5 py-0.5"
          >
            ✓ up to date
          </span>
        </div>
      </header>

      <p v-if="meta?.description" class="text-sm text-slate-700">
        {{ meta.description }}
      </p>

      <section v-if="node.hasVersionConflict" class="bg-orange-50 border border-orange-200 p-2 rounded text-sm">
        <p class="font-semibold text-orange-800">⚠ Version conflict</p>
        <p>Requested: {{ node.requestedVersion ?? '—' }}</p>
        <p>Selected: {{ node.selectedVersion }}</p>
      </section>

      <section v-if="meta" class="text-sm space-y-1">
        <p v-if="meta.licenses.length > 0">
          <span class="text-slate-500">License:</span>
          {{ meta.licenses.map((l) => l.spdxId ?? l.name).join(', ') }}
        </p>
        <p v-if="meta.repoUrl">
          <span class="text-slate-500">Repository:</span>
          <a :href="meta.repoUrl" target="_blank" rel="noopener" class="text-blue-600 underline break-all">{{ meta.repoUrl }}</a>
        </p>
        <p v-if="meta.homepage">
          <span class="text-slate-500">Homepage:</span>
          <a :href="meta.homepage" target="_blank" rel="noopener" class="text-blue-600 underline break-all">{{ meta.homepage }}</a>
        </p>
        <p v-if="meta.publishedAt">
          <span class="text-slate-500">Published:</span> {{ fmtDate(meta.publishedAt) }}
        </p>
      </section>

      <p v-else-if="'status' in node.metadata && node.metadata.status === 'unavailable'" class="text-xs italic text-slate-500">
        metadata unavailable
      </p>

      <section class="text-sm space-y-1 pt-2 border-t border-slate-100">
        <p>
          <span class="text-slate-500">Configurations:</span>
          {{ node.configurations.join(', ') }}
        </p>
        <p v-if="inDegree !== null">
          <span class="text-slate-500">Depended on by:</span> {{ inDegree }} node(s)
        </p>
        <p>
          <span class="text-slate-500">Depth:</span> {{ node.depth }}
        </p>
        <p v-if="node.modules.length > 0">
          <span class="text-slate-500">Modules:</span> {{ node.modules.join(', ') }}
        </p>
      </section>
    </div>
  </aside>
</template>
