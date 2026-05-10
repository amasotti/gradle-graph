import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'

const CACHE_DIR = join(homedir(), '.cache', 'gradle-graph')
const TTL_MS = 24 * 60 * 60 * 1000

interface LatestEntry {
  version: string
  fetchedAt: string
}

function latestPath(group: string, artifact: string): string {
  return join(CACHE_DIR, ...group.split('.'), artifact, '_latest.json')
}

export async function readLatestCache(
  group: string,
  artifact: string
): Promise<string | undefined> {
  try {
    const raw = await readFile(latestPath(group, artifact), 'utf8')
    const entry = JSON.parse(raw) as LatestEntry
    if (Date.now() - new Date(entry.fetchedAt).getTime() < TTL_MS) return entry.version
  } catch {
    // cache miss or parse error
  }
  return undefined
}

export async function writeLatestCache(
  group: string,
  artifact: string,
  version: string
): Promise<void> {
  const path = latestPath(group, artifact)
  try {
    await mkdir(dirname(path), { recursive: true })
    const entry: LatestEntry = { version, fetchedAt: new Date().toISOString() }
    await writeFile(path, JSON.stringify(entry), 'utf8')
  } catch {
    // non-fatal
  }
}
