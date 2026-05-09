#!/usr/bin/env node
import { Command, Option } from 'commander'
import type { CliFlags } from './config.js'

interface RawCliOpts {
  config?: string[]
  module?: string[]
  port?: string
  open: boolean // commander auto-handles --no-open → open: false
  cache: boolean // --no-cache → cache: false
  offline?: boolean
  adapter?: 'text' | 'init-script'
  gradleArgs?: string
  verbose?: boolean
  json?: boolean
}

const program = new Command()
  .name('gradle-graph')
  .description('Visualize a Gradle project external dependency graph')
  .argument('[path]', 'Path to Gradle project root', '.')
  .option('-c, --config <name...>', 'Gradle configurations to extract')
  .option('-m, --module <name...>', 'Limit to specific modules')
  .option('--port <number>', 'Server port (auto-increments to next free in 7777-7799)')
  .option('--no-open', 'Do not open browser automatically')
  .option('--no-cache', 'Bypass enrichment cache')
  .option('--offline', 'Skip network enrichment (use Gradle cache POMs only)')
  .addOption(
    new Option('--adapter <name>', 'Dependency source adapter').choices(['text', 'init-script'])
  )
  .option('--gradle-args <args>', 'Extra args passed to gradle (quoted string)')
  .option('-v, --verbose', 'Verbose logs')
  .option('--json', 'Print graph JSON to stdout instead of serving UI')
  .action(async (path: string, raw: RawCliOpts) => {
    const { logger, setLevel } = await import('./util/logger.js')
    const { loadConfigFile, mergeConfig } = await import('./config.js')
    const { runPipeline } = await import('./pipeline.js')

    if (raw.verbose) setLevel('debug')
    if (raw.json) setLevel('silent') // keep stdout clean for piping

    const flags: CliFlags = {
      path,
      ...(raw.config && { config: raw.config }),
      ...(raw.module && { module: raw.module }),
      ...(raw.port !== undefined && { port: Number(raw.port) }),
      open: raw.open,
      cache: raw.cache,
      ...(raw.offline !== undefined && { offline: raw.offline }),
      ...(raw.adapter && { adapter: raw.adapter }),
      ...(raw.gradleArgs && { gradleArgs: raw.gradleArgs }),
      ...(raw.verbose !== undefined && { verbose: raw.verbose }),
      ...(raw.json !== undefined && { json: raw.json }),
    }

    const file = await loadConfigFile(path)
    const opts = mergeConfig(file, flags)

    try {
      await runPipeline(opts)
    } catch (err) {
      logger.error({ err }, 'pipeline failed')
      process.stderr.write(`gradle-graph: ${(err as Error).message}\n`)
      process.exit(1)
    }
  })

await program.parseAsync(process.argv)
