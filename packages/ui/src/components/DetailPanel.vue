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
  <aside class="detail-panel">
    <div v-if="store.selectedLoading" class="detail-panel__status">Loading…</div>
    <div v-else-if="store.selectedError" class="detail-panel__status detail-panel__status--error">
      {{ store.selectedError }}
    </div>

    <div v-else-if="node === null" class="detail-panel__empty">
      <p class="detail-panel__eyebrow">Project radar</p>
      <h2 class="detail-panel__title">{{ store.graph?.meta.projectName ?? 'Project' }}</h2>
      <p class="detail-panel__lede">
        Click a node to inspect metadata, version state, and usage context.
      </p>
      <dl class="detail-panel__stats">
        <dt class="detail-panel__term">Nodes</dt>
        <dd>{{ store.nodeCount }}</dd>
        <dt class="detail-panel__term">Edges</dt>
        <dd>{{ store.edgeCount }}</dd>
        <dt class="detail-panel__term">Conflicts</dt>
        <dd>{{ store.conflictCount }}</dd>
        <dt class="detail-panel__term">Configurations</dt>
        <dd>{{ store.configurations.join(', ') || '—' }}</dd>
      </dl>
      <p class="detail-panel__note">
        Search keeps working by package substring while the graph stays fully labeled.
      </p>
    </div>

    <div v-else class="detail-panel__content">
      <header class="detail-panel__header">
        <p class="detail-panel__eyebrow">Dependency readout</p>
        <h2 class="detail-panel__title detail-panel__title--node">{{ node.artifact }}</h2>
        <p class="detail-panel__group">{{ node.group }}</p>
        <div class="detail-panel__version-row">
          <span>{{ node.selectedVersion }}</span>
          <span
            v-if="node.latestVersion && node.latestVersion !== node.selectedVersion"
            class="detail-panel__badge detail-panel__badge--outdated"
          >
            ↑ {{ node.latestVersion }} available
          </span>
          <span
            v-else-if="node.latestVersion"
            class="detail-panel__badge detail-panel__badge--ok"
          >
            ✓ up to date
          </span>
        </div>
      </header>

      <p v-if="meta?.description" class="detail-panel__description">
        {{ meta.description }}
      </p>

      <section
        v-if="node.hasVersionConflict"
        class="detail-panel__callout detail-panel__callout--warning"
      >
        <p class="detail-panel__callout-title">⚠ Version conflict</p>
        <p>Requested: {{ node.requestedVersion ?? '—' }}</p>
        <p>Selected: {{ node.selectedVersion }}</p>
      </section>

      <section v-if="meta" class="detail-panel__section">
        <p v-if="meta.licenses.length > 0">
          <span class="detail-panel__term">License:</span>
          {{ meta.licenses.map((l) => l.spdxId ?? l.name).join(', ') }}
        </p>
        <p v-if="meta.repoUrl">
          <span class="detail-panel__term">Repository:</span>
          <a :href="meta.repoUrl" target="_blank" rel="noopener" class="detail-panel__link">{{ meta.repoUrl }}</a>
        </p>
        <p v-if="meta.homepage">
          <span class="detail-panel__term">Homepage:</span>
          <a :href="meta.homepage" target="_blank" rel="noopener" class="detail-panel__link">{{ meta.homepage }}</a>
        </p>
        <p v-if="meta.publishedAt">
          <span class="detail-panel__term">Published:</span> {{ fmtDate(meta.publishedAt) }}
        </p>
      </section>

      <p
        v-else-if="'status' in node.metadata && node.metadata.status === 'unavailable'"
        class="detail-panel__note"
      >
        metadata unavailable
      </p>

      <section class="detail-panel__section detail-panel__section--facts">
        <p>
          <span class="detail-panel__term">Configurations:</span>
          {{ node.configurations.join(', ') }}
        </p>
        <p v-if="inDegree !== null">
          <span class="detail-panel__term">Depended on by:</span> {{ inDegree }} node(s)
        </p>
        <p>
          <span class="detail-panel__term">Depth:</span> {{ node.depth }}
        </p>
        <p v-if="node.modules.length > 0">
          <span class="detail-panel__term">Modules:</span> {{ node.modules.join(', ') }}
        </p>
      </section>
    </div>
  </aside>
</template>
