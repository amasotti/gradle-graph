#!/usr/bin/env node
import { Command, InvalidArgumentError, Option } from 'commander'
import type { CliFlags } from './config.js'

interface RawCliOpts {
  config?: string[]
  module?: string[]
  port?: number
  open: boolean // commander auto-handles --no-open → open: false
  cache: boolean // --no-cache → cache: false
  offline?: boolean
  adapter?: 'text' | 'init-script'
  gradleArgs?: string
  gradleCmd?: string
  verbose?: boolean
  json?: boolean
}

function parsePort(value: string): number {
  const n = Number.parseInt(value, 10)
  if (!Number.isInteger(n) || n <= 0 || n > 65535) {
    throw new InvalidArgumentError('--port must be an integer in 1-65535')
  }
  return n
}

const program = new Command()
  .name('gradle-graph')
  .description('Visualize a Gradle project external dependency graph')
  .argument('[path]', 'Path to Gradle project root', '.')
  .option('-c, --config <name...>', 'Gradle configurations to extract')
  .option('-m, --module <name...>', 'Limit to specific modules')
  .addOption(
    new Option(
      '--port <number>',
      'Server port (default 7777, auto-increments to next free in 7777-7799 when default)'
    ).argParser(parsePort)
  )
  .option('--no-open', 'Do not open browser automatically')
  .option('--no-cache', 'Bypass enrichment cache')
  .option('--offline', 'Skip network enrichment (use Gradle cache POMs only)')
  .addOption(
    new Option('--adapter <name>', 'Dependency source adapter').choices(['text', 'init-script'])
  )
  .option(
    '--gradle-args <args>',
    'Extra args passed to gradle (whitespace-split; quoted-arg support is not provided)'
  )
  .option(
    '--gradle-cmd <cmd>',
    'Command used to invoke gradle, e.g. "doppler run -- ./gradlew" (whitespace-split; default: ./gradlew)'
  )
  .option('-v, --verbose', 'Verbose logs')
  .option('--json', 'Print graph JSON to stdout instead of serving UI')
  .action(async (path: string, raw: RawCliOpts) => {
    // Set quiet mode BEFORE importing logger so the file-only stream is selected.
    if (raw.json) process.env.GRADLE_GRAPH_QUIET = '1'

    const { logger, setLevel } = await import('./util/logger.js')
    const { loadConfigFile, mergeConfig } = await import('./config.js')
    const { runPipeline } = await import('./pipeline.js')

    if (raw.verbose) setLevel('debug')

    const flags: CliFlags = {
      path,
      ...(raw.config && { config: raw.config }),
      ...(raw.module && { module: raw.module }),
      ...(raw.port !== undefined && { port: raw.port, explicitPort: true }),
      open: raw.open,
      cache: raw.cache,
      ...(raw.offline !== undefined && { offline: raw.offline }),
      ...(raw.adapter && { adapter: raw.adapter }),
      ...(raw.gradleArgs && { gradleArgs: raw.gradleArgs }),
      ...(raw.gradleCmd && { gradleCmd: raw.gradleCmd }),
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

try {
  await program.parseAsync(process.argv)
} catch (err) {
  process.stderr.write(`gradle-graph: ${(err as Error).message}\n`)
  process.exit(1)
}
