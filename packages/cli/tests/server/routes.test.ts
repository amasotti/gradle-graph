import type { CytoscapeGraph, DependencyInsightReport, Graph, RawGraph } from '@gradle-graph/shared'
import { describe, expect, it } from 'vitest'
import { buildGraph, toCytoscape } from '../../src/model/graph.js'
import { registerRoutes } from '../../src/server/routes.js'
import { createServer } from '../../src/server/server.js'

function makeFixture(): { graph: Graph; cytoscape: CytoscapeGraph } {
  const raw: RawGraph = {
    modules: [{ name: 'app', path: ':app' }],
    nodes: [
      {
        id: 'org.example:app:1.0.0',
        group: 'org.example',
        artifact: 'app',
        selectedVersion: '1.0.0',
        hasVersionConflict: false,
        isModule: true,
        modules: ['app'],
        configurations: ['runtimeClasspath'],
      },
      {
        id: 'org.springframework:spring-core:6.1.2',
        group: 'org.springframework',
        artifact: 'spring-core',
        selectedVersion: '6.1.2',
        hasVersionConflict: false,
        isModule: false,
        modules: ['app'],
        configurations: ['runtimeClasspath'],
      },
    ],
    edges: [
      {
        source: 'org.example:app:1.0.0',
        target: 'org.springframework:spring-core:6.1.2',
        configuration: 'runtimeClasspath',
      },
    ],
    warnings: [],
  }
  const graph = buildGraph(raw, 'demo-project')
  return { graph, cytoscape: toCytoscape(graph) }
}

async function makeApp() {
  const { graph, cytoscape } = makeFixture()
  const app = createServer()
  registerRoutes(app, {
    graph,
    cytoscape,
    getInsight: async (_node, configuration) =>
      ({
        dependency: 'org.springframework:spring-core',
        summary: 'org.springframework:spring-core:6.1.2',
        configuration,
        module: 'app',
        selectionReasons: ['Requested directly'],
        paths: [{ nodes: ['org.springframework:spring-core:6.1.2', 'runtimeClasspath'] }],
      }) satisfies DependencyInsightReport,
  })
  await app.ready()
  return app
}

describe('routes', () => {
  it('GET /api/health returns ok', async () => {
    const app = await makeApp()
    const res = await app.inject({ method: 'GET', url: '/api/health' })
    expect(res.statusCode).toBe(200)
    expect(res.json()).toEqual({ status: 'ok' })
    await app.close()
  })

  it('GET /api/graph returns Cytoscape wire format', async () => {
    const app = await makeApp()
    const res = await app.inject({ method: 'GET', url: '/api/graph' })
    expect(res.statusCode).toBe(200)
    const body = res.json() as CytoscapeGraph
    expect(body.elements.nodes).toHaveLength(2)
    expect(body.elements.edges).toHaveLength(1)
    expect(body.meta.projectName).toBe('demo-project')
    expect(body.meta.configurations).toContain('runtimeClasspath')
    await app.close()
  })

  it('GET /api/node/:id returns the node when found', async () => {
    const app = await makeApp()
    const res = await app.inject({
      method: 'GET',
      url: '/api/node/org.springframework:spring-core:6.1.2',
    })
    expect(res.statusCode).toBe(200)
    const body = res.json()
    expect(body.id).toBe('org.springframework:spring-core:6.1.2')
    expect(body.artifact).toBe('spring-core')
    await app.close()
  })

  it('GET /api/node/:id returns RFC 7807 404 when not found', async () => {
    const app = await makeApp()
    const res = await app.inject({ method: 'GET', url: '/api/node/no:such:node' })
    expect(res.statusCode).toBe(404)
    expect(res.headers['content-type']).toContain('application/problem+json')
    const body = res.json()
    expect(body.type).toBe('https://gradle-graph/errors/node-not-found')
    expect(body.status).toBe(404)
    expect(body.node).toBe('no:such:node')
    await app.close()
  })

  it('GET /api/insight/:id returns structured dependency insight', async () => {
    const app = await makeApp()
    const res = await app.inject({
      method: 'GET',
      url: '/api/insight/org.springframework:spring-core:6.1.2?cfg=runtimeClasspath',
    })
    expect(res.statusCode).toBe(200)
    const body = res.json() as DependencyInsightReport
    expect(body.configuration).toBe('runtimeClasspath')
    expect(body.selectionReasons).toEqual(['Requested directly'])
    expect(body.paths[0]?.nodes).toEqual([
      'org.springframework:spring-core:6.1.2',
      'runtimeClasspath',
    ])
    await app.close()
  })
})
