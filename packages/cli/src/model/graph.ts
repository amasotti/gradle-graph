import type {
  CytoscapeEdge,
  CytoscapeGraph,
  CytoscapeNode,
  Graph,
  GraphEdge,
  GraphNode,
  NodeId,
  RawGraph,
} from '@gradle-graph/shared'

// ── buildGraph ────────────────────────────────────────────────────────────────

export function buildGraph(raw: RawGraph, projectName: string): Graph {
  // 1. Compute in-degree for each node
  const inDegree = new Map<NodeId, number>()
  for (const node of raw.nodes) {
    inDegree.set(node.id, 0)
  }
  for (const edge of raw.edges) {
    inDegree.set(edge.target, (inDegree.get(edge.target) ?? 0) + 1)
  }

  // 2. Build adjacency list (source -> targets)
  const adjacency = new Map<NodeId, NodeId[]>()
  for (const node of raw.nodes) {
    adjacency.set(node.id, [])
  }
  for (const edge of raw.edges) {
    const children = adjacency.get(edge.source)
    if (children !== undefined) {
      children.push(edge.target)
    }
  }

  // 3. BFS from roots (nodes with in-degree = 0) to compute depths
  const depths = new Map<NodeId, number>()
  const queue: Array<{ id: NodeId; depth: number }> = []

  for (const node of raw.nodes) {
    if ((inDegree.get(node.id) ?? 0) === 0) {
      depths.set(node.id, 1)
      queue.push({ id: node.id, depth: 1 })
    }
  }

  let head = 0
  while (head < queue.length) {
    const item = queue[head]
    head++
    if (item === undefined) continue

    const children = adjacency.get(item.id) ?? []
    for (const childId of children) {
      const childDepth = item.depth + 1
      const existing = depths.get(childId)
      if (existing === undefined || childDepth < existing) {
        depths.set(childId, childDepth)
        queue.push({ id: childId, depth: childDepth })
      }
    }
  }

  // v1: RawNode carries no per-module context (the adapter tracks configurations,
  // not which project module declared the dependency). All modules are assigned to
  // every node. Per-node membership will be accurate once the adapter annotates RawNode.modules.
  const moduleNames = raw.modules.map((m) => m.name)

  // 5. Build GraphNode[]
  const nodes: GraphNode[] = raw.nodes.map((rawNode) => {
    const node: GraphNode = {
      id: rawNode.id,
      group: rawNode.group,
      artifact: rawNode.artifact,
      selectedVersion: rawNode.selectedVersion,
      hasVersionConflict: rawNode.hasVersionConflict,
      isModule: rawNode.isModule,
      modules: moduleNames,
      configurations: rawNode.configurations,
      depth: depths.get(rawNode.id) ?? 1,
      metadata: { status: 'pending' },
    }
    if (rawNode.requestedVersion !== undefined) {
      node.requestedVersion = rawNode.requestedVersion
    }
    return node
  })

  // 6. Build GraphEdge[]
  const edges: GraphEdge[] = raw.edges.map((e) => ({
    source: e.source,
    target: e.target,
    configuration: e.configuration,
  }))

  return {
    projectName,
    generatedAt: new Date().toISOString(),
    modules: [...raw.modules],
    nodes,
    edges,
    warnings: [...raw.warnings],
  }
}

// ── toCytoscape ───────────────────────────────────────────────────────────────

export function toCytoscape(graph: Graph): CytoscapeGraph {
  // Compute in-degree for weight
  const inDegree = new Map<NodeId, number>()
  for (const node of graph.nodes) {
    inDegree.set(node.id, 0)
  }
  for (const edge of graph.edges) {
    inDegree.set(edge.target, (inDegree.get(edge.target) ?? 0) + 1)
  }

  const cyNodes: CytoscapeNode[] = graph.nodes.map((node) => ({
    data: {
      id: node.id,
      label: node.artifact,
      group: node.group,
      artifact: node.artifact,
      version: node.selectedVersion,
      isModule: node.isModule,
      hasConflict: node.hasVersionConflict,
      isOutdated:
        node.latestVersion !== undefined &&
        node.latestVersion !== node.selectedVersion &&
        !node.isModule,
      depth: node.depth,
      configurations: node.configurations,
      weight: inDegree.get(node.id) ?? 0,
    },
  }))

  const cyEdges: CytoscapeEdge[] = graph.edges.map((edge, index) => ({
    data: {
      id: `e_${index}`,
      source: edge.source,
      target: edge.target,
      configuration: edge.configuration,
    },
  }))

  // Collect unique configurations across all nodes
  const configSet = new Set<string>()
  for (const node of graph.nodes) {
    for (const cfg of node.configurations) {
      configSet.add(cfg)
    }
  }

  return {
    elements: {
      nodes: cyNodes,
      edges: cyEdges,
    },
    meta: {
      projectName: graph.projectName,
      generatedAt: graph.generatedAt,
      configurations: Array.from(configSet),
      warnings: graph.warnings,
    },
  }
}
