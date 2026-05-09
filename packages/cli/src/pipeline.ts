import open from 'open'
import { GradleTextAdapter } from './adapters/gradle-text.js'
import type { DependencySource } from './adapters/types.js'
import type { ResolvedOpts } from './config.js'
import { enrichNodes } from './enrichment/enricher.js'
import { buildGraph, toCytoscape } from './model/graph.js'
import { registerRoutes } from './server/routes.js'
import { attachShutdown, createServer, startServer } from './server/server.js'
import { registerStatic } from './server/static.js'
import { ExecError } from './util/exec.js'
import { detectGradleProject } from './util/gradle-detect.js'
import { logger } from './util/logger.js'

function pickAdapter(name: ResolvedOpts['adapter']): DependencySource {
  if (name === 'text') return new GradleTextAdapter()
  throw new Error(`Adapter "${name}" is not yet implemented (planned: Phase 14).`)
}

export async function runPipeline(opts: ResolvedOpts): Promise<void> {
  const project = await detectGradleProject(opts.path)
  logger.info(
    { projectName: project.projectName, modules: project.modules.length },
    'project detected'
  )

  const adapter = pickAdapter(opts.adapter)

  // If user didn't pass --module and the project has subprojects, scan all of them.
  // Otherwise the root `:dependencies` task often returns nothing on multi-module setups.
  const modules = opts.modules.length > 0 ? opts.modules : project.modules

  let raw: Awaited<ReturnType<DependencySource['extract']>>
  try {
    raw = await adapter.extract({
      projectPath: project.projectPath,
      configurations: opts.configurations,
      modules,
      gradleArgs: opts.gradleArgs,
    })
  } catch (err) {
    if (err instanceof ExecError) {
      process.stderr.write(err.result.stderr)
    }
    throw err
  }

  const graph = buildGraph(raw, project.projectName)
  logger.info({ nodes: graph.nodes.length, edges: graph.edges.length }, 'graph built')

  await enrichNodes(graph.nodes, {
    offline: opts.offline,
    noCache: opts.noCache,
    skipGroups: opts.skipGroups,
  })

  const cytoscape = toCytoscape(graph)

  if (opts.json) {
    process.stdout.write(`${JSON.stringify(cytoscape)}\n`)
    return
  }

  const app = createServer()
  registerRoutes(app, { graph, cytoscape })
  await registerStatic(app)
  attachShutdown(app)

  const port = await startServer(app, { port: opts.port, explicit: opts.explicitPort })
  const url = `http://127.0.0.1:${port}`
  logger.info({ url }, 'serving')
  process.stderr.write(`gradle-graph serving on ${url}\n`)

  if (opts.open) {
    await open(url)
  }
}
