import type {
  CytoscapeGraph,
  DependencyInsightReport,
  Graph,
  GraphNode,
} from '@gradle-graph/shared'
import type { FastifyInstance } from 'fastify'
import { problem } from './errors.js'

export interface RouteContext {
  graph: Graph
  cytoscape: CytoscapeGraph
  getInsight?: (node: GraphNode, configuration: string) => Promise<DependencyInsightReport>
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

  app.get<{ Params: { id: string }; Querystring: { cfg?: string } }>(
    '/api/insight/:id',
    async (req, reply) => {
      const { id } = req.params
      const configuration = req.query.cfg
      if (configuration === undefined || configuration.trim().length === 0) {
        return problem(reply, {
          type: 'https://gradle-graph/errors/missing-configuration',
          title: 'Missing configuration',
          status: 400,
          detail: 'Query parameter "cfg" is required.',
        })
      }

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

      if (ctx.getInsight === undefined) {
        return problem(reply, {
          type: 'https://gradle-graph/errors/insight-unavailable',
          title: 'Insight unavailable',
          status: 501,
          detail: 'Dependency insight is not configured for this server instance.',
        })
      }

      try {
        return await ctx.getInsight(node, configuration)
      } catch (err) {
        return problem(reply, {
          type: 'https://gradle-graph/errors/insight-failed',
          title: 'Failed to resolve dependency insight',
          status: 502,
          detail: (err as Error).message,
        })
      }
    }
  )
}
