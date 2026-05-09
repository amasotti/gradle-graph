import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { parse as parseYaml } from 'yaml'

export type AdapterName = 'text' | 'init-script'

export interface ConfigFile {
  configurations?: string[]
  modules?: string[]
  adapter?: AdapterName
  enrichment?: {
    skipGroups?: string[]
  }
}

export interface CliFlags {
  path: string
  config?: string[]
  module?: string[]
  port?: number
  open?: boolean
  cache?: boolean
  offline?: boolean
  adapter?: AdapterName
  gradleArgs?: string
  verbose?: boolean
  json?: boolean
}

export interface ResolvedOpts {
  path: string
  configurations: string[]
  modules: string[]
  port: number
  open: boolean
  noCache: boolean
  offline: boolean
  adapter: AdapterName
  gradleArgs: string[]
  verbose: boolean
  json: boolean
  skipGroups: string[]
}

const CONFIG_FILES = ['.gradle-graph.json', '.gradle-graph.yml', '.gradle-graph.yaml']

export async function loadConfigFile(projectPath: string): Promise<ConfigFile | undefined> {
  for (const name of CONFIG_FILES) {
    const path = join(projectPath, name)
    try {
      const content = await readFile(path, 'utf8')
      return name.endsWith('.json') ? JSON.parse(content) : parseYaml(content)
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') continue
      throw new Error(`Failed to read ${path}: ${(err as Error).message}`)
    }
  }
  return undefined
}

export function mergeConfig(file: ConfigFile | undefined, flags: CliFlags): ResolvedOpts {
  return {
    path: flags.path,
    configurations: flags.config ?? file?.configurations ?? ['runtimeClasspath'],
    modules: flags.module ?? file?.modules ?? [],
    port: flags.port ?? 7777,
    open: flags.open !== false,
    noCache: flags.cache === false,
    offline: flags.offline === true,
    adapter: flags.adapter ?? file?.adapter ?? 'text',
    gradleArgs: flags.gradleArgs ? flags.gradleArgs.split(/\s+/).filter(Boolean) : [],
    verbose: flags.verbose === true,
    json: flags.json === true,
    skipGroups: file?.enrichment?.skipGroups ?? [],
  }
}
