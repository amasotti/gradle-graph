import type { License, NodeMetadata } from '@gradle-graph/shared'
import { logger } from '../util/logger.js'

const BASE = 'https://api.deps.dev/v3'

interface DepsDevVersionResponse {
  description?: string
  publishedAt?: string
  licenses?: string[]
  links?: { homepage?: string; repo?: string }
}

export async function fetchDepsDev(
  group: string,
  artifact: string,
  version: string
): Promise<NodeMetadata | undefined> {
  const url = `${BASE}/systems/maven/packages/${encodeURIComponent(`${group}:${artifact}`)}/versions/${encodeURIComponent(version)}`
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(10_000) })
    if (!res.ok) {
      logger.debug({ status: res.status, url }, 'deps.dev returned non-200')
      return undefined
    }
    const data = (await res.json()) as DepsDevVersionResponse
    return mapToMetadata(data)
  } catch (err) {
    logger.debug({ err, url }, 'deps.dev fetch failed')
    return undefined
  }
}

function mapToMetadata(data: DepsDevVersionResponse): NodeMetadata {
  const licenses: License[] = (data.licenses ?? []).map((l) => ({
    name: l,
    spdxId: l.startsWith('LicenseRef') ? undefined : l,
  }))

  return {
    description: data.description ?? undefined,
    homepage: data.links?.homepage ?? undefined,
    repoUrl: data.links?.repo ?? undefined,
    licenses,
    publishedAt: data.publishedAt ?? undefined,
  }
}
