import type { RawGraph } from '@gradle-graph/shared'
import { describe, expect, it } from 'vitest'
import { formatGAV, isValidNodeId, parseGAV, toNodeId } from '../../src/model/coords.js'
import { buildGraph, toCytoscape } from '../../src/model/graph.js'

// ── coords ────────────────────────────────────────────────────────────────────

describe('parseGAV', () => {
  it('parses a valid NodeId into group/artifact/version', () => {
    expect(parseGAV('org.springframework:spring-core:6.1.2')).toEqual({
      group: 'org.springframework',
      artifact: 'spring-core',
      version: '6.1.2',
    })
  })

  it('throws for a NodeId with fewer than 3 segments', () => {
    expect(() => parseGAV('a:b')).toThrow('Invalid NodeId')
  })
})

describe('formatGAV', () => {
  it('formats a GAV back into a canonical NodeId string', () => {
    expect(formatGAV({ group: 'g', artifact: 'a', version: '1.0' })).toBe('g:a:1.0')
  })
})

describe('toNodeId', () => {
  it('builds a NodeId from individual components', () => {
    expect(toNodeId('g', 'a', '1.0')).toBe('g:a:1.0')
  })
})

describe('isValidNodeId', () => {
  it('returns true for valid NodeId', () => {
    expect(isValidNodeId('g:a:1.0')).toBe(true)
  })

  it('returns false for NodeId with only 2 segments', () => {
    expect(isValidNodeId('g:a')).toBe(false)
  })

  it('returns false for NodeId with empty segment', () => {
    expect(isValidNodeId('g:a:')).toBe(false)
  })
})

// ── buildGraph ────────────────────────────────────────────────────────────────

const rawA: RawGraph = {
  modules: [{ name: ':app', path: '/project/app' }],
  nodes: [
    {
      id: 'com.example:lib-a:1.0',
      group: 'com.example',
      artifact: 'lib-a',
      selectedVersion: '1.0',
      hasVersionConflict: false,
      isModule: false,
      modules: ['app'],
      configurations: ['runtimeClasspath'],
    },
    {
      id: 'com.example:lib-b:2.0',
      group: 'com.example',
      artifact: 'lib-b',
      selectedVersion: '2.0',
      hasVersionConflict: false,
      isModule: false,
      modules: ['app'],
      configurations: ['runtimeClasspath'],
    },
  ],
  edges: [
    {
      source: 'com.example:lib-a:1.0',
      target: 'com.example:lib-b:2.0',
      configuration: 'runtimeClasspath',
    },
  ],
  warnings: [],
}

const rawB: RawGraph = {
  modules: [],
  nodes: [
    {
      id: 'org.springframework:spring-core:6.1.2',
      group: 'org.springframework',
      artifact: 'spring-core',
      requestedVersion: '6.0.5',
      selectedVersion: '6.1.2',
      hasVersionConflict: true,
      isModule: false,
      modules: [],
      configurations: ['runtimeClasspath'],
    },
  ],
  edges: [],
  warnings: [],
}

describe('buildGraph — rawA (two nodes, one edge)', () => {
  const graph = buildGraph(rawA, 'my-project')

  it('produces 2 nodes', () => {
    expect(graph.nodes).toHaveLength(2)
  })

  it('produces 1 edge', () => {
    expect(graph.edges).toHaveLength(1)
  })

  it('lib-a has depth 1 (no incoming edges → root)', () => {
    const libA = graph.nodes.find((n) => n.artifact === 'lib-a')
    expect(libA?.depth).toBe(1)
  })

  it('lib-b has depth 2 (one hop from lib-a)', () => {
    const libB = graph.nodes.find((n) => n.artifact === 'lib-b')
    expect(libB?.depth).toBe(2)
  })

  it('lib-b has metadata status pending', () => {
    const libB = graph.nodes.find((n) => n.artifact === 'lib-b')
    expect(libB?.metadata).toEqual({ status: 'pending' })
  })

  it('preserves per-node module provenance from raw nodes', () => {
    const libA = graph.nodes.find((n) => n.artifact === 'lib-a')
    expect(libA?.modules).toEqual(['app'])
  })

  it('projectName is my-project', () => {
    expect(graph.projectName).toBe('my-project')
  })

  it('generatedAt is a non-empty ISO date string', () => {
    expect(typeof graph.generatedAt).toBe('string')
    expect(graph.generatedAt.length).toBeGreaterThan(0)
  })
})

describe('buildGraph — rawB (version conflict node)', () => {
  const graph = buildGraph(rawB, 'conflict-project')

  it('node has hasVersionConflict true', () => {
    expect(graph.nodes[0]?.hasVersionConflict).toBe(true)
  })

  it('node has requestedVersion 6.0.5', () => {
    expect(graph.nodes[0]?.requestedVersion).toBe('6.0.5')
  })

  it('node has selectedVersion 6.1.2', () => {
    expect(graph.nodes[0]?.selectedVersion).toBe('6.1.2')
  })

  it('node has depth 1 (no incoming edges)', () => {
    expect(graph.nodes[0]?.depth).toBe(1)
  })
})

// ── toCytoscape ───────────────────────────────────────────────────────────────

describe('toCytoscape — from rawA graph', () => {
  const graph = buildGraph(rawA, 'my-project')
  const cy = toCytoscape(graph)

  it('elements.nodes has length 2', () => {
    expect(cy.elements.nodes).toHaveLength(2)
  })

  it('elements.edges has length 1', () => {
    expect(cy.elements.edges).toHaveLength(1)
  })

  it('first edge has id e_0', () => {
    expect(cy.elements.edges[0]?.data.id).toBe('e_0')
  })

  it('lib-b node has weight 1 (in-degree = 1)', () => {
    const libB = cy.elements.nodes.find((n) => n.data.artifact === 'lib-b')
    expect(libB?.data.weight).toBe(1)
  })

  it('lib-a node has weight 0 (in-degree = 0)', () => {
    const libA = cy.elements.nodes.find((n) => n.data.artifact === 'lib-a')
    expect(libA?.data.weight).toBe(0)
  })

  it('lib-a node has label lib-a', () => {
    const libA = cy.elements.nodes.find((n) => n.data.artifact === 'lib-a')
    expect(libA?.data.label).toBe('lib-a')
  })

  it('lib-b node has hasConflict false', () => {
    const libB = cy.elements.nodes.find((n) => n.data.artifact === 'lib-b')
    expect(libB?.data.hasConflict).toBe(false)
  })

  it('meta.projectName is my-project', () => {
    expect(cy.meta.projectName).toBe('my-project')
  })

  it('meta.configurations contains runtimeClasspath', () => {
    expect(cy.meta.configurations).toContain('runtimeClasspath')
    expect(cy.meta.configurations).toHaveLength(1)
  })
})

describe('toCytoscape — from rawB graph (version conflict)', () => {
  it('maps hasVersionConflict to hasConflict: true', () => {
    const cy = toCytoscape(buildGraph(rawB, 'test'))
    const springCore = cy.elements.nodes.find(
      (n) => n.data.id === 'org.springframework:spring-core:6.1.2'
    )
    expect(springCore).toBeDefined()
    expect(springCore?.data.hasConflict).toBe(true)
  })
})
