import type { CytoscapeGraph } from '@gradle-graph/shared'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import FilterBar from '../src/components/FilterBar.vue'
import { useFilters } from '../src/composables/useFilters'
import { useGraphStore } from '../src/stores/graph'

function makeGraph(): CytoscapeGraph {
  return {
    elements: { nodes: [], edges: [] },
    meta: {
      projectName: 'demo',
      generatedAt: '2026-05-09T00:00:00Z',
      configurations: ['runtimeClasspath', 'testRuntimeClasspath'],
      warnings: [],
    },
  }
}

describe('FilterBar', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('renders configuration options', () => {
    const store = useGraphStore()
    store.graph = makeGraph()
    const wrapper = mount(FilterBar)
    const opts = wrapper.findAll('option').map((o) => o.text())
    expect(opts).toEqual(['runtimeClasspath', 'testRuntimeClasspath'])
  })

  it('updates search input value', async () => {
    const store = useGraphStore()
    store.graph = makeGraph()
    const wrapper = mount(FilterBar)
    const input = wrapper.find('[data-testid="search"]')
    await input.setValue('spring')
    expect((input.element as HTMLInputElement).value).toBe('spring')
  })

  it('renders graph status and the new search placeholder', () => {
    const store = useGraphStore()
    store.graph = makeGraph()

    const wrapper = mount(FilterBar)

    expect(wrapper.text()).toContain('demo')
    expect(wrapper.text()).toContain('nodes')
    expect(wrapper.get('[data-testid="search"]').attributes('placeholder')).toContain(
      'Search packages'
    )
  })

  it('uses store-backed filter state instead of leaking module-global state', async () => {
    const store = useGraphStore()
    store.graph = makeGraph()

    const firstFilters = useFilters()
    firstFilters.search.value = 'guava'

    const wrapper = mount(FilterBar)
    const input = wrapper.find('[data-testid="search"]')
    expect((input.element as HTMLInputElement).value).toBe('guava')

    const secondFilters = useFilters()
    secondFilters.search.value = 'spring'
    await wrapper.vm.$nextTick()

    expect(firstFilters.search.value).toBe('spring')
  })
})
