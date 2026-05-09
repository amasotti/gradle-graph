import { readdir, readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import type { License, NodeMetadata } from '@gradle-graph/shared'
import { logger } from '../util/logger.js'

const GRADLE_CACHE = resolve(homedir(), '.gradle', 'caches', 'modules-2', 'files-2.1')

export async function readLocalPom(
  group: string,
  artifact: string,
  version: string
): Promise<NodeMetadata | undefined> {
  // Gradle stores POMs under <group>/<artifact>/<version>/<hash>/<artifact>-<version>.pom
  const versionDir = join(GRADLE_CACHE, group, artifact, version)
  try {
    const hashDirs = await readdir(versionDir)
    for (const hashDir of hashDirs) {
      const pomFile = join(versionDir, hashDir, `${artifact}-${version}.pom`)
      try {
        const content = await readFile(pomFile, 'utf8')
        return parsePomXml(content)
      } catch {}
    }
  } catch {
    // Gradle cache dir doesn't exist or version not cached
    logger.debug({ group, artifact, version }, 'local POM not found in Gradle cache')
  }
  return undefined
}

export function parsePomXml(xml: string): NodeMetadata {
  // Minimal regex-based POM parsing — no XML parser dependency
  const description = extractXml(xml, 'description')
  const url = extractXml(xml, 'url')
  const scmUrl = extractXml(xml, 'url', 'scm') // <scm><url>

  // Extract all <license> blocks from the <licenses> container
  const licensesMatch = xml.match(/<licenses[^>]*>([\s\S]*?)<\/licenses>/i)
  const licensesBlock = licensesMatch?.[1]
  const licenses: License[] = []
  if (licensesBlock) {
    for (const match of licensesBlock.matchAll(/<license[^>]*>([\s\S]*?)<\/license>/gi)) {
      const block = match[1]
      const name = extractXml(block, 'name')
      const licenseUrl = extractXml(block, 'url')
      if (name) licenses.push({ name, url: licenseUrl ?? undefined })
    }
  }

  return {
    description: description ?? undefined,
    homepage: url ?? undefined,
    repoUrl: scmUrl ?? url ?? undefined,
    licenses,
  }
}

function extractXml(xml: string, tag: string, parent?: string): string | undefined {
  let source = xml
  if (parent) {
    const parentMatch = xml.match(new RegExp(`<${parent}[^>]*>([\\s\\S]*?)<\\/${parent}>`, 'i'))
    if (!parentMatch) return undefined
    source = parentMatch[1]
  }
  const match = source.match(new RegExp(`<${tag}[^>]*>\\s*([^<]+?)\\s*<\\/${tag}>`, 'i'))
  return match?.[1]?.trim() ?? undefined
}
