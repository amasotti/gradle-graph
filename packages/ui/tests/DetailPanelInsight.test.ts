import type { CytoscapeGraph, DependencyInsightReport, GraphNode } from '@gradle-graph/shared'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import DetailPanel from '../src/components/DetailPanel.vue'
import { useGraphStore } from '../src/stores/graph'

const fetchInsightMock = vi.fn<(id: string, cfg: string) => Promise<DependencyInsightReport>>()

vi.mock('../src/api/client', async () => {
  const actual = await vi.importActual<typeof import('../src/api/client')>('../src/api/client')
  return {
    ...actual,
    fetchInsight: (id: string, cfg: string) => fetchInsightMock(id, cfg),
  }
})

function makeGraph(): CytoscapeGraph {
  return {
    elements: { nodes: [], edges: [] },
    meta: {
      projectName: 'demo',
      generatedAt: '2026-05-10T00:00:00Z',
      configurations: ['runtimeClasspath'],
      warnings: [],
    },
  }
}

function makeNode(): GraphNode {
  return {
    id: 'org.springframework:spring-core:6.1.2',
    group: 'org.springframework',
    artifact: 'spring-core',
    selectedVersion: '6.1.2',
    hasVersionConflict: false,
    isModule: false,
    modules: ['app'],
    configurations: ['runtimeClasspath'],
    depth: 2,
    metadata: { status: 'pending' },
  }
}

describe('DetailPanel insight section', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    fetchInsightMock.mockReset()
  })

  it('loads and renders the why tree for the selected node', async () => {
    const store = useGraphStore()
    store.graph = makeGraph()
    store.activeConfig = 'runtimeClasspath'
    store.selectedNode = makeNode()

    fetchInsightMock.mockResolvedValue({
      dependency: 'org.springframework:spring-core',
      summary: 'org.springframework:spring-core:6.1.2',
      configuration: 'runtimeClasspath',
      module: 'app',
      selectionReasons: ['Requested directly'],
      paths: [
        {
          nodes: [
            'org.springframework:spring-core:6.1.2',
            'org.springframework.boot:spring-boot-starter:3.3.0',
            'runtimeClasspath',
          ],
        },
      ],
    })

    const wrapper = mount(DetailPanel)
    await wrapper.get('[data-testid="insight-toggle"]').trigger('click')
    await flushPromises()

    expect(fetchInsightMock).toHaveBeenCalledWith(
      'org.springframework:spring-core:6.1.2',
      'runtimeClasspath'
    )
    expect(wrapper.text()).toContain('Requested directly')
    expect(wrapper.text()).toContain('spring-boot-starter:3.3.0')
    expect(wrapper.text()).toContain('runtimeClasspath')
  })
})
