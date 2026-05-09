import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import type { NodeMetadata } from '@gradle-graph/shared'
import { logger } from '../util/logger.js'

const CACHE_VERSION = 1
const DEFAULT_CACHE_DIR = resolve(homedir(), '.cache', 'gradle-graph')

type CacheEntry = { _v: number } & NodeMetadata

export async function readCache(
  group: string,
  artifact: string,
  version: string,
  cacheDir?: string
): Promise<NodeMetadata | undefined> {
  const filePath = cachePath(group, artifact, version, cacheDir)
  try {
    const raw = await readFile(filePath, 'utf8')
    const entry = JSON.parse(raw) as CacheEntry
    if (entry._v !== CACHE_VERSION) {
      logger.debug({ filePath, entryVersion: entry._v }, 'cache version mismatch, treating as miss')
      return undefined
    }
    const { _v: _, ...metadata } = entry
    // Coerce missing licenses field (defensive: cache file could be hand-edited)
    return { ...metadata, licenses: metadata.licenses ?? [] } as NodeMetadata
  } catch {
    return undefined
  }
}

export async function writeCache(
  group: string,
  artifact: string,
  version: string,
  metadata: NodeMetadata,
  cacheDir?: string
): Promise<void> {
  const filePath = cachePath(group, artifact, version, cacheDir)
  try {
    await mkdir(dirname(filePath), { recursive: true })
    const entry: CacheEntry = { _v: CACHE_VERSION, ...metadata }
    await writeFile(filePath, JSON.stringify(entry, null, 2), 'utf8')
    logger.debug({ filePath }, 'cache written')
  } catch (err) {
    logger.warn({ err, filePath }, 'failed to write cache entry')
  }
}

function cachePath(group: string, artifact: string, version: string, cacheDir?: string): string {
  const root = cacheDir ?? DEFAULT_CACHE_DIR
  const resolved = join(root, group, artifact, `${version}.json`)
  if (!resolved.startsWith(`${root}/`) && resolved !== root) {
    throw new Error(`Invalid cache path components: ${group}/${artifact}/${version}`)
  }
  return resolved
}
