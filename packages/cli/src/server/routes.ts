import type { CytoscapeGraph, Graph } from '@gradle-graph/shared'
import type { FastifyInstance } from 'fastify'
import { problem } from './errors.js'

export interface RouteContext {
  graph: Graph
  cytoscape: CytoscapeGraph
}

export function registerRoutes(app: FastifyInstance, ctx: RouteContext): void {
  app.get('/api/health', async () => ({ status: 'ok' }))

  app.get('/api/graph', async () => ctx.cytoscape)

  app.get<{ Params: { id: string } }>('/api/node/:id', async (req, reply) => {
    const { id } = req.params
    const node = ctx.graph.nodes.find((n) => n.id === id)
    if (node === undefined) {
      return problem(reply, {
        type: 'https://gradle-graph/errors/node-not-found',
        title: 'Node not found',
        status: 404,
        detail: `No node with id "${id}"`,
        node: id,
      })
    }
    return node
  })
}
