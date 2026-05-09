import type { NodeId } from '@gradle-graph/shared'

export interface GAV {
  group: string
  artifact: string
  version: string
}

/** Parse a NodeId string ("group:artifact:version") into its components. */
export function parseGAV(id: NodeId): GAV {
  const parts = id.split(':')
  if (parts.length !== 3)
    throw new Error(`Invalid NodeId: "${id}" — expected group:artifact:version`)
  return { group: parts[0] as string, artifact: parts[1] as string, version: parts[2] as string }
}

/** Format a GAV object back into a canonical NodeId string. */
export function formatGAV(gav: GAV): NodeId {
  return `${gav.group}:${gav.artifact}:${gav.version}`
}

/** Build a NodeId from individual components. */
export function toNodeId(group: string, artifact: string, version: string): NodeId {
  return `${group}:${artifact}:${version}`
}

/** Returns true if the NodeId string is valid (has exactly 3 colon-separated segments, all non-empty). */
export function isValidNodeId(id: string): boolean {
  const parts = id.split(':')
  return parts.length === 3 && parts.every((p) => p.length > 0)
}
