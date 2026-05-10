import type { GraphNode, NodeMetadata } from '@gradle-graph/shared'
import pLimit from 'p-limit'
import { logger } from '../util/logger.js'
import { readCache, writeCache } from './cache.js'
import { readLatestCache, writeLatestCache } from './cache-latest.js'
import { fetchDepsDev, fetchLatestVersion } from './deps-dev.js'
import { parsePomXml, readLocalPom } from './pom-cache.js'

const CONCURRENCY = 8

export interface EnrichmentOpts {
  offline?: boolean // skip deps.dev + Maven Central
  noCache?: boolean // skip reading from disk cache
  skipGroups?: string[] // groups to skip entirely (e.g. internal packages)
}

export async function enrichNodes(nodes: GraphNode[], opts: EnrichmentOpts = {}): Promise<void> {
  const limit = pLimit(CONCURRENCY)
  const tasks = nodes
    .filter((n) => !n.isModule)
    .filter((n) => !(opts.skipGroups ?? []).includes(n.group))
    .map((node) => limit(() => enrichOne(node, opts)))
  await Promise.all(tasks)
}

async function enrichOne(node: GraphNode, opts: EnrichmentOpts): Promise<void> {
  const { group, artifact, selectedVersion: version } = node

  // 1. Disk cache
  if (!opts.noCache) {
    const cached = await readCache(group, artifact, version)
    if (cached) {
      node.metadata = cached
      return
    }
  }

  // 2. Local Gradle POM
  const localPom = await readLocalPom(group, artifact, version)
  if (localPom) {
    node.metadata = localPom
    await writeCache(group, artifact, version, localPom)
    return
  }

  if (!opts.offline) {
    // 3. deps.dev — fetch metadata + latest version in parallel
    const cached = await readLatestCache(group, artifact)
    const [depsDev, latestFromApi] = await Promise.all([
      fetchDepsDev(group, artifact, version),
      cached !== undefined ? Promise.resolve(cached) : fetchLatestVersion(group, artifact),
    ])

    const latest = cached ?? latestFromApi
    if (latest !== undefined) {
      node.latestVersion = latest
      if (latestFromApi !== undefined && cached === undefined) {
        void writeLatestCache(group, artifact, latest)
      }
    }

    if (depsDev) {
      node.metadata = depsDev
      await writeCache(group, artifact, version, depsDev)
      return
    }

    // 4. Maven Central POM
    const mavenPom = await fetchMavenCentralPom(group, artifact, version)
    if (mavenPom) {
      node.metadata = mavenPom
      await writeCache(group, artifact, version, mavenPom)
      return
    }
  }

  logger.debug({ group, artifact, version }, 'metadata unavailable')
  node.metadata = { status: 'unavailable' }
}

async function fetchMavenCentralPom(
  group: string,
  artifact: string,
  version: string
): Promise<NodeMetadata | undefined> {
  const groupPath = group.replace(/\./g, '/')
  const url = `https://repo1.maven.org/maven2/${groupPath}/${artifact}/${version}/${artifact}-${version}.pom`
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(10_000) })
    if (!res.ok) return undefined
    const xml = await res.text()
    return parsePomXml(xml)
  } catch (err) {
    logger.debug({ err, group, artifact, version }, 'Maven Central POM fetch failed')
    return undefined
  }
}
