import open from 'open'
import { GradleInsightService } from './adapters/gradle-insight.js'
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
import { spinFail, spinStart, spinStop, spinSucceed, spinUpdate } from './util/progress.js'

function pickAdapter(name: ResolvedOpts['adapter']): DependencySource {
  if (name === 'text') return new GradleTextAdapter()
  throw new Error(`Adapter "${name}" is not yet implemented (planned: Phase 14).`)
}

export async function runPipeline(opts: ResolvedOpts): Promise<void> {
  spinStart('Detecting Gradle project…')
  const project = await detectGradleProject(opts.path)
  logger.info(
    { projectName: project.projectName, modules: project.modules.length },
    'project detected'
  )
  spinUpdate(
    `${project.projectName} — ${project.modules.length} module${project.modules.length === 1 ? '' : 's'} detected`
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
      gradleCmd: opts.gradleCmd,
      onProgress: (current, total, label) => {
        spinUpdate(`Gradle [${current}/${total}] ${label}`)
      },
    })
  } catch (err) {
    spinFail('Gradle failed')
    if (err instanceof ExecError) {
      process.stderr.write(err.result.stderr)
    }
    throw err
  }
  spinSucceed(`Gradle done — ${raw.nodes.length} raw deps`)

  spinStart('Building graph…')
  const graph = buildGraph(raw, project.projectName)
  logger.info({ nodes: graph.nodes.length, edges: graph.edges.length }, 'graph built')
  spinSucceed(`Graph: ${graph.nodes.length} nodes, ${graph.edges.length} edges`)

  spinStart(`Enriching ${graph.nodes.length} nodes…`)
  await enrichNodes(graph.nodes, {
    offline: opts.offline,
    noCache: opts.noCache,
    skipGroups: opts.skipGroups,
  })
  spinSucceed('Enrichment done')

  const cytoscape = toCytoscape(graph)

  if (opts.json) {
    spinStop()
    process.stdout.write(`${JSON.stringify(cytoscape)}\n`)
    return
  }

  spinStart('Starting server…')
  const app = createServer()
  const insightService = new GradleInsightService({
    projectPath: project.projectPath,
    gradleCmd: opts.gradleCmd,
    gradleArgs: opts.gradleArgs,
    modules: graph.modules,
  })
  registerRoutes(app, {
    graph,
    cytoscape,
    getInsight: (node, configuration) => insightService.getInsight(node, configuration),
  })
  await registerStatic(app)
  attachShutdown(app)

  const port = await startServer(app, { port: opts.port, explicit: opts.explicitPort })
  const url = `http://127.0.0.1:${port}`
  logger.info({ url }, 'serving')
  spinSucceed(`Serving on ${url}`)

  if (opts.open) {
    await open(url)
  }
}
