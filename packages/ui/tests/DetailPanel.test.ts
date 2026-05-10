import type { CytoscapeGraph, GraphNode } from '@gradle-graph/shared'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import DetailPanel from '../src/components/DetailPanel.vue'
import { useGraphStore } from '../src/stores/graph'

function makeGraph(): CytoscapeGraph {
  return {
    elements: {
      nodes: [
        {
          data: {
            id: 'g:a:1',
            label: 'a',
            group: 'g',
            artifact: 'a',
            version: '1',
            isModule: false,
            hasConflict: false,
            depth: 1,
            configurations: ['runtimeClasspath'],
            weight: 0,
          },
        },
      ],
      edges: [],
    },
    meta: {
      projectName: 'demo',
      generatedAt: '2026-05-09T00:00:00Z',
      configurations: ['runtimeClasspath'],
      warnings: [],
    },
  }
}

describe('DetailPanel', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('shows project summary when no node is selected', () => {
    const store = useGraphStore()
    store.graph = makeGraph()
    const wrapper = mount(DetailPanel)
    expect(wrapper.text()).toContain('demo')
    expect(wrapper.text()).toContain('Nodes')
  })

  it('shows the redesigned project summary empty state', () => {
    const store = useGraphStore()
    store.graph = makeGraph()

    const wrapper = mount(DetailPanel)

    expect(wrapper.text()).toContain('Project radar')
    expect(wrapper.text()).toContain('Click a node to inspect')
  })

  it('renders metadata fields for selected node', () => {
    const store = useGraphStore()
    store.graph = makeGraph()
    const node: GraphNode = {
      id: 'g:a:1',
      group: 'g',
      artifact: 'a',
      requestedVersion: '1',
      selectedVersion: '1',
      hasVersionConflict: false,
      isModule: false,
      modules: ['app'],
      configurations: ['runtimeClasspath'],
      depth: 1,
      metadata: {
        description: 'A library',
        homepage: 'https://example.org',
        repoUrl: 'https://github.com/x/y',
        licenses: [{ name: 'Apache-2.0', spdxId: 'Apache-2.0' }],
        publishedAt: '2024-01-15T00:00:00Z',
      },
    }
    store.selectedId = node.id
    store.selectedNode = node

    const wrapper = mount(DetailPanel)
    const txt = wrapper.text()
    expect(txt).toContain('a')
    expect(txt).toContain('A library')
    expect(txt).toContain('Apache-2.0')
    expect(txt).toContain('2024-01-15')
    expect(txt).toContain('runtimeClasspath')
    expect(txt).toContain('Depth')
  })

  it('shows version conflict block when hasVersionConflict is true', () => {
    const store = useGraphStore()
    store.graph = makeGraph()
    store.selectedNode = {
      id: 'g:a:2',
      group: 'g',
      artifact: 'a',
      requestedVersion: '1',
      selectedVersion: '2',
      hasVersionConflict: true,
      isModule: false,
      modules: [],
      configurations: ['runtimeClasspath'],
      depth: 1,
      metadata: { status: 'unavailable' },
    }
    const wrapper = mount(DetailPanel)
    expect(wrapper.text()).toContain('Version conflict')
    expect(wrapper.text()).toContain('Requested: 1')
    expect(wrapper.text()).toContain('Selected: 2')
  })
})
