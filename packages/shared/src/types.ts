// ── Primitives ────────────────────────────────────────────────────────────────

export type NodeId = string // "group:artifact:version" canonical form

// ── Metadata ─────────────────────────────────────────────────────────────────

export interface License {
  name: string
  url?: string
  spdxId?: string
}

export interface NodeMetadata {
  description?: string
  homepage?: string
  repoUrl?: string // Best-effort: prefer scm.url, fallback url
  licenses: License[]
  publishedAt?: string // ISO date string
}

export type MetadataResult = NodeMetadata | { status: 'pending' } | { status: 'unavailable' }

export interface DependencyInsightPath {
  nodes: string[]
}

export interface DependencyInsightReport {
  dependency: string
  summary: string
  configuration: string
  module: string | null
  selectionReasons: string[]
  paths: DependencyInsightPath[]
}

// ── Internal model (server-side) ─────────────────────────────────────────────

export interface ModuleInfo {
  name: string
  path: string
}

export interface Warning {
  message: string
  configuration?: string
  module?: string
}

export interface GraphNode {
  id: NodeId
  group: string
  artifact: string
  requestedVersion?: string
  selectedVersion: string
  hasVersionConflict: boolean
  isModule: boolean
  modules: string[]
  configurations: string[]
  depth: number
  metadata: MetadataResult
  latestVersion?: string
}

export interface GraphEdge {
  source: NodeId
  target: NodeId
  configuration: string
}

export interface Graph {
  projectName: string
  generatedAt: string // ISO date string
  modules: ModuleInfo[]
  nodes: GraphNode[]
  edges: GraphEdge[]
  warnings: Warning[]
}

// ── Adapter / extraction layer ───────────────────────────────────────────────

export interface ExtractOpts {
  projectPath: string
  configurations: string[]
  modules?: string[]
  gradleArgs?: string[]
  gradleCmd?: string
  onProgress?: (current: number, total: number, label: string) => void
}

export interface RawNode {
  id: NodeId
  group: string
  artifact: string
  requestedVersion?: string
  selectedVersion: string
  hasVersionConflict: boolean
  isModule: boolean
  modules: string[]
  configurations: string[]
}

export interface RawEdge {
  source: NodeId
  target: NodeId
  configuration: string
}

export interface RawGraph {
  modules: ModuleInfo[]
  nodes: RawNode[] // unique by GAV across all configs
  edges: RawEdge[]
  warnings: Warning[]
}

// ── Wire format (GET /api/graph response) ────────────────────────────────────

export interface CytoscapeNodeData {
  id: NodeId
  label: string
  group: string
  artifact: string
  version: string
  isModule: boolean
  hasConflict: boolean
  isOutdated: boolean
  depth: number
  configurations: string[]
  weight: number // in-degree; used for node sizing
}

export interface CytoscapeEdgeData {
  id: string // "e_<index>"
  source: NodeId
  target: NodeId
  configuration: string
}

export interface CytoscapeNode {
  data: CytoscapeNodeData
}

export interface CytoscapeEdge {
  data: CytoscapeEdgeData
}

export interface CytoscapeElements {
  nodes: CytoscapeNode[]
  edges: CytoscapeEdge[]
}

export interface CytoscapeGraphMeta {
  projectName: string
  generatedAt: string
  configurations: string[]
  warnings: Warning[]
}

export interface CytoscapeGraph {
  elements: CytoscapeElements
  meta: CytoscapeGraphMeta
}
