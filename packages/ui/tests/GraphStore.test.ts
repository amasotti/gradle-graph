import type { CytoscapeGraph, GraphNode } from '@gradle-graph/shared'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useGraphStore } from '../src/stores/graph'

const fetchGraphMock = vi.fn<() => Promise<CytoscapeGraph>>()
const fetchNodeMock = vi.fn<(id: string) => Promise<GraphNode>>()

vi.mock('../src/api/client', () => ({
  fetchGraph: () => fetchGraphMock(),
  fetchNode: (id: string) => fetchNodeMock(id),
}))

function makeGraph(configurations: string[]): CytoscapeGraph {
  return {
    elements: { nodes: [], edges: [] },
    meta: {
      projectName: 'demo',
      generatedAt: '2026-05-10T00:00:00Z',
      configurations,
      warnings: [],
    },
  }
}

function makeNode(id: string): GraphNode {
  return {
    id,
    group: 'g',
    artifact: id,
    selectedVersion: '1',
    hasVersionConflict: false,
    isModule: false,
    modules: ['app'],
    configurations: ['runtimeClasspath'],
    depth: 1,
    metadata: { status: 'pending' },
  }
}

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

describe('graph store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    fetchGraphMock.mockReset()
    fetchNodeMock.mockReset()
  })

  it('ignores stale node responses when a newer selection wins', async () => {
    const store = useGraphStore()
    const first = deferred<GraphNode>()
    const second = deferred<GraphNode>()

    fetchNodeMock
      .mockImplementationOnce(() => first.promise)
      .mockImplementationOnce(() => second.promise)

    const firstSelection = store.selectNode('g:first:1')
    const secondSelection = store.selectNode('g:second:1')

    second.resolve(makeNode('g:second:1'))
    await secondSelection
    first.resolve(makeNode('g:first:1'))
    await firstSelection

    expect(store.selectedId).toBe('g:second:1')
    expect(store.selectedNode?.id).toBe('g:second:1')
    expect(store.selectedLoading).toBe(false)
  })

  it('resets an invalid active configuration when a new graph loads', async () => {
    const store = useGraphStore()
    store.activeConfig = 'testRuntimeClasspath'

    fetchGraphMock
      .mockResolvedValueOnce(makeGraph(['runtimeClasspath', 'testRuntimeClasspath']))
      .mockResolvedValueOnce(makeGraph(['runtimeClasspath']))

    await store.load()
    expect(store.activeConfig).toBe('testRuntimeClasspath')

    await store.load()
    expect(store.activeConfig).toBe('runtimeClasspath')
  })
})
