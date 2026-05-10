import type { DependencyInsightReport, GraphNode, ModuleInfo } from '@gradle-graph/shared'
import { type ExecResult, exec } from '../util/exec.js'

export interface ParseInsightOpts {
  dependency: string
  configuration: string
  module: string | null
}

export interface GradleInsightServiceOpts {
  projectPath: string
  gradleCmd: string
  gradleArgs: string[]
  modules: ModuleInfo[]
}

type ExecFn = (cmd: string, args: string[], cwd: string) => Promise<ExecResult>

function isCoordinateLine(line: string): boolean {
  const trimmed = line.trim()
  if (trimmed.length === 0) return false
  if (/^project\s+:[^\s]+$/.test(trimmed)) return true
  return /^[A-Za-z0-9_.-]+:[A-Za-z0-9_.-]+(?::[^\s]+)?(?:\s*->\s*[^\s]+)?$/.test(trimmed)
}

function stripTreePrefix(line: string): string | null {
  const trimmed = line.trim()
  if (trimmed.startsWith('\\--- ')) return trimmed.slice(5).trim()
  if (trimmed.startsWith('+--- ')) return trimmed.slice(5).trim()
  return null
}

export function parseDependencyInsightOutput(
  output: string,
  opts: ParseInsightOpts
): DependencyInsightReport {
  const blocks = output
    .split(/\r?\n\s*\r?\n/)
    .map((block) => block.trimEnd())
    .filter((block) => block.trim().length > 0)

  let summary = opts.dependency
  const selectionReasons: string[] = []
  const paths: Array<{ nodes: string[] }> = []

  for (const block of blocks) {
    const lines = block
      .split(/\r?\n/)
      .map((line) => line.trimEnd())
      .filter((line) => line.trim().length > 0)

    const first = lines[0]?.trim()
    if (first === undefined) continue

    if (block.includes('Selection reasons:')) {
      if (isCoordinateLine(first)) summary = first
      let inReasons = false
      for (const line of lines) {
        const trimmed = line.trim()
        if (trimmed === 'Selection reasons:') {
          inReasons = true
          continue
        }
        if (!inReasons) continue
        if (trimmed.startsWith('- ')) {
          selectionReasons.push(trimmed.slice(2).trim())
        }
      }
      continue
    }

    if (!isCoordinateLine(first)) continue

    const nodes = [first]
    for (const line of lines.slice(1)) {
      const node = stripTreePrefix(line)
      if (node !== null) nodes.push(node)
    }
    if (nodes.length > 0) {
      if (summary === opts.dependency) summary = nodes[0] ?? summary
      paths.push({ nodes })
    }
  }

  return {
    dependency: opts.dependency,
    summary,
    configuration: opts.configuration,
    module: opts.module,
    selectionReasons,
    paths,
  }
}

export class GradleInsightService {
  private readonly cache = new Map<string, DependencyInsightReport>()

  constructor(
    private readonly opts: GradleInsightServiceOpts,
    private readonly execFn: ExecFn = exec
  ) {}

  async getInsight(node: GraphNode, configuration: string): Promise<DependencyInsightReport> {
    const moduleName = node.modules[0] ?? null
    const dependency = `${node.group}:${node.artifact}`
    const cacheKey = `${moduleName ?? 'root'}:${configuration}:${dependency}`
    const cached = this.cache.get(cacheKey)
    if (cached !== undefined) return cached

    const modulePath =
      moduleName === null
        ? null
        : (this.opts.modules.find((m) => m.name === moduleName)?.path ?? null)
    const [executable, ...cmdPrefix] = this.opts.gradleCmd.split(/\s+/).filter(Boolean) as [
      string,
      ...string[],
    ]
    const taskName = modulePath !== null ? `${modulePath}:dependencyInsight` : 'dependencyInsight'
    const args = [
      ...cmdPrefix,
      taskName,
      '--dependency',
      dependency,
      '--configuration',
      configuration,
      '--console=plain',
      '--no-daemon',
      ...this.opts.gradleArgs,
    ]

    const result = await this.execFn(executable, args, this.opts.projectPath)
    const report = parseDependencyInsightOutput(result.stdout, {
      dependency,
      configuration,
      module: moduleName,
    })
    this.cache.set(cacheKey, report)
    return report
  }
}
