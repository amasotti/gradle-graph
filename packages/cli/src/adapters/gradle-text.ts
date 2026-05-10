import { access, constants } from 'node:fs/promises'
import { join } from 'node:path'
import type { ExtractOpts, RawEdge, RawGraph, RawNode, Warning } from '@gradle-graph/shared'
import { toNodeId } from '../model/coords.js'
import { exec } from '../util/exec.js'
import { logger } from '../util/logger.js'
import type { DependencySource } from './types.js'

// ── Internal parse types ──────────────────────────────────────────────────────

interface ParsedCoord {
  group: string
  artifact: string
  requestedVersion?: string
  selectedVersion: string
  hasVersionConflict: boolean
  isModule: boolean
  isStar: boolean // (*)  subtree already shown
  skip: boolean // (c) or (n) — skip entirely
}

// ── Coordinate parser ─────────────────────────────────────────────────────────

function parseCoord(raw: string): ParsedCoord | null {
  // Strip trailing markers before deciding which variant we have
  let str = raw.trim()
  let isStar = false

  if (str.endsWith(' (*)')) {
    isStar = true
    str = str.slice(0, -4).trim()
  } else if (str.endsWith(' (c)')) {
    return {
      group: '',
      artifact: '',
      selectedVersion: '',
      hasVersionConflict: false,
      isModule: false,
      isStar: false,
      skip: true,
    }
  } else if (str.endsWith(' (n)')) {
    return {
      group: '',
      artifact: '',
      selectedVersion: '',
      hasVersionConflict: false,
      isModule: false,
      isStar: false,
      skip: true,
    }
  }

  // Project dependency: "project :module-name"
  if (str.startsWith('project ')) {
    const moduleName = normalizeModuleName(str.slice('project '.length).trim())
    return {
      group: 'project',
      artifact: moduleName,
      selectedVersion: 'project',
      hasVersionConflict: false,
      isModule: true,
      isStar,
      skip: false,
    }
  }

  // group:artifact:version -> selected  (version conflict)
  const conflictMatch = /^([^\s:]+):([^\s:]+):([^\s]+)\s*->\s*([^\s]+)$/.exec(str)
  if (conflictMatch !== null) {
    const [, group, artifact, requestedVersion, selectedVersion] = conflictMatch
    return {
      group: group as string,
      artifact: artifact as string,
      requestedVersion: requestedVersion as string,
      selectedVersion: selectedVersion as string,
      hasVersionConflict: true,
      isModule: false,
      isStar,
      skip: false,
    }
  }

  // group:artifact -> selected  (BOM-managed, no requested version)
  const bomMatch = /^([^\s:]+):([^\s:]+)\s*->\s*([^\s]+)$/.exec(str)
  if (bomMatch !== null) {
    const [, group, artifact, selectedVersion] = bomMatch
    return {
      group: group as string,
      artifact: artifact as string,
      selectedVersion: selectedVersion as string,
      hasVersionConflict: false,
      isModule: false,
      isStar,
      skip: false,
    }
  }

  // group:artifact:version  (plain)
  const plainMatch = /^([^\s:]+):([^\s:]+):([^\s]+)$/.exec(str)
  if (plainMatch !== null) {
    const [, group, artifact, selectedVersion] = plainMatch
    return {
      group: group as string,
      artifact: artifact as string,
      selectedVersion: selectedVersion as string,
      hasVersionConflict: false,
      isModule: false,
      isStar,
      skip: false,
    }
  }

  return null
}

// ── Section / tree-line detection ─────────────────────────────────────────────

const SECTION_HEADER_RE = /^(\w[\w.]*) - /
const TREE_LINE_RE = /^([ |]*)[+\\]--- (.+)$/
const INDENT_UNIT = 4 // each level is 4 characters: "|   " or "    "

function treeDepth(prefix: string): number {
  return Math.floor(prefix.length / INDENT_UNIT)
}

function normalizeModuleName(modulePath: string): string {
  return modulePath.replace(/^:/, '').replace(/:/g, '/')
}

// ── Public parser ─────────────────────────────────────────────────────────────

export function parseGradleOutput(
  output: string,
  configuration: string
): { nodes: RawNode[]; edges: RawEdge[]; warnings: Warning[] } {
  const lines = output.split('\n')

  // Node map keyed by "group:artifact:selectedVersion"
  const nodeMap = new Map<string, RawNode>()
  const edges: RawEdge[] = []
  const warnings: Warning[] = []

  // Track which edges have been emitted to avoid duplicates
  const emittedEdges = new Set<string>()

  // Current configuration being parsed (may change as we scan multiple configs)
  let currentConfig: string | null = null
  // Stack of [nodeId] tracking the ancestry at each depth level
  // stack[d] = the nodeId of the node at depth d
  const parentStack: (string | null)[] = []

  let inSection = false
  let sectionHasContent = false

  for (const rawLine of lines) {
    const line = rawLine.trimEnd()

    // Detect new section header
    const sectionMatch = SECTION_HEADER_RE.exec(line)
    if (sectionMatch !== null && !TREE_LINE_RE.test(line)) {
      // Warn if previous section was detected but empty
      if (inSection && !sectionHasContent && currentConfig !== null) {
        logger.debug({ configuration: currentConfig }, 'empty dependency section')
      }

      currentConfig = sectionMatch[1] as string
      inSection = true
      sectionHasContent = false
      parentStack.length = 0
      continue
    }

    if (!inSection) continue

    // Failure/resolution error lines
    if (line.includes('Could not resolve') || line.includes('No configuration matching')) {
      warnings.push({ message: line.trim(), configuration: currentConfig ?? configuration })
      continue
    }

    const treeMatch = TREE_LINE_RE.exec(line)
    if (treeMatch === null) continue

    sectionHasContent = true

    const prefix = treeMatch[1] as string
    const coordRaw = treeMatch[2] as string
    const depth = treeDepth(prefix) + 1 // depth 1 = direct dependency

    const coord = parseCoord(coordRaw)
    if (coord === null) {
      logger.debug({ line }, 'unparseable tree line')
      continue
    }
    if (coord.skip) continue

    const cfg = currentConfig ?? configuration
    const nodeId = toNodeId(coord.group, coord.artifact, coord.selectedVersion)

    // Upsert node
    const existing = nodeMap.get(nodeId)
    if (existing === null || existing === undefined) {
      const node: RawNode = {
        id: nodeId,
        group: coord.group,
        artifact: coord.artifact,
        selectedVersion: coord.selectedVersion,
        hasVersionConflict: coord.hasVersionConflict,
        isModule: coord.isModule,
        modules: [],
        configurations: [cfg],
      }
      if (coord.requestedVersion !== undefined) {
        node.requestedVersion = coord.requestedVersion
      }
      nodeMap.set(nodeId, node)
    } else {
      // Merge configurations
      if (!existing.configurations.includes(cfg)) {
        existing.configurations.push(cfg)
      }
      existing.selectedVersion = coord.selectedVersion
      if (coord.hasVersionConflict && !existing.hasVersionConflict) {
        existing.hasVersionConflict = true
      }
      if (coord.requestedVersion !== undefined && existing.requestedVersion === undefined) {
        existing.requestedVersion = coord.requestedVersion
      }
    }

    // Emit edge from parent (if any)
    const parentId = depth > 1 ? (parentStack[depth - 1] ?? null) : null
    if (parentId !== null) {
      const edgeKey = `${parentId}|${nodeId}|${cfg}`
      if (!emittedEdges.has(edgeKey)) {
        emittedEdges.add(edgeKey)
        edges.push({ source: parentId, target: nodeId, configuration: cfg })
      }
    }

    // Update parent stack at this depth — but only if not a (*) node
    // (a (*) node won't have children to reference, so we can still record it for edge purposes)
    if (!coord.isStar) {
      parentStack[depth] = nodeId
      // Truncate any deeper entries (we moved up or sideways)
      parentStack.length = depth + 1
    } else {
      // For (*) nodes, don't update the stack — they have no children
      parentStack.length = Math.min(parentStack.length, depth)
    }
  }

  if (inSection && !sectionHasContent && currentConfig !== null) {
    logger.debug({ configuration: currentConfig }, 'empty dependency section')
  }

  return {
    nodes: Array.from(nodeMap.values()),
    edges,
    warnings,
  }
}

// ── Adapter ───────────────────────────────────────────────────────────────────

export class GradleTextAdapter implements DependencySource {
  readonly name = 'gradle-text'

  async isAvailable(projectPath: string): Promise<boolean> {
    try {
      await access(join(projectPath, 'gradlew'), constants.X_OK)
      return true
    } catch {
      return false
    }
  }

  async extract(opts: ExtractOpts): Promise<RawGraph> {
    const {
      projectPath,
      configurations,
      modules = [],
      gradleArgs = [],
      gradleCmd = './gradlew',
      onProgress,
    } = opts

    const [executable, ...cmdPrefix] = gradleCmd.split(/\s+/).filter(Boolean) as [
      string,
      ...string[],
    ]

    const nodeMap = new Map<string, RawNode>()
    const edgeSet = new Set<string>()
    const edges: RawEdge[] = []
    const warnings: Warning[] = []

    const tasks: Array<{ module: string | null; cfg: string }> = []

    if (modules.length === 0) {
      for (const cfg of configurations) {
        tasks.push({ module: null, cfg })
      }
    } else {
      for (const mod of modules) {
        for (const cfg of configurations) {
          tasks.push({ module: mod, cfg })
        }
      }
    }

    for (const [i, { module, cfg }] of tasks.entries()) {
      const taskName = module !== null ? `${module}:dependencies` : 'dependencies'
      const label = module !== null ? `${module} (${cfg})` : cfg
      onProgress?.(i + 1, tasks.length, label)

      const args = [
        ...cmdPrefix,
        taskName,
        '--configuration',
        cfg,
        '--console=plain',
        '--no-daemon',
        ...gradleArgs,
      ]

      logger.debug({ taskName, cfg, projectPath, executable }, 'running gradle dependencies')

      const result = await exec(executable, args, projectPath)
      const stdout = result.stdout
      const parsed = parseGradleOutput(stdout, cfg)
      const moduleName = module === null ? undefined : normalizeModuleName(module)

      for (const node of parsed.nodes) {
        if (moduleName !== undefined && !node.modules.includes(moduleName)) {
          node.modules.push(moduleName)
        }
        const existing = nodeMap.get(node.id)
        if (existing === undefined) {
          nodeMap.set(node.id, node)
        } else {
          for (const m of node.modules) {
            if (!existing.modules.includes(m)) {
              existing.modules.push(m)
            }
          }
          for (const c of node.configurations) {
            if (!existing.configurations.includes(c)) {
              existing.configurations.push(c)
            }
          }
          existing.selectedVersion = node.selectedVersion
          if (node.hasVersionConflict) existing.hasVersionConflict = true
          if (node.requestedVersion !== undefined && existing.requestedVersion === undefined) {
            existing.requestedVersion = node.requestedVersion
          }
        }
      }

      for (const edge of parsed.edges) {
        const key = `${edge.source}|${edge.target}|${edge.configuration}`
        if (!edgeSet.has(key)) {
          edgeSet.add(key)
          edges.push(edge)
        }
      }

      warnings.push(...parsed.warnings)
    }

    return {
      modules: modules.map((m) => ({ name: normalizeModuleName(m), path: m })),
      nodes: Array.from(nodeMap.values()),
      edges,
      warnings,
    }
  }
}
