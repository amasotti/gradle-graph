import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { NodeMetadata } from '@gradle-graph/shared'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { readCache, writeCache } from '../../src/enrichment/cache.js'

describe('cache', () => {
  let dir: string

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'gradle-graph-cache-test-'))
  })

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true })
  })

  const sampleMetadata: NodeMetadata = {
    description: 'A test library',
    homepage: 'https://example.com',
    repoUrl: 'https://github.com/example/lib',
    licenses: [{ name: 'Apache-2.0', spdxId: 'Apache-2.0' }],
    publishedAt: '2024-01-15T00:00:00Z',
  }

  it('write then read returns the same metadata', async () => {
    await writeCache('com.example', 'lib', '1.0.0', sampleMetadata, dir)
    const result = await readCache('com.example', 'lib', '1.0.0', dir)
    expect(result).toEqual(sampleMetadata)
  })

  it('read on missing file returns undefined', async () => {
    const result = await readCache('com.example', 'missing', '9.9.9', dir)
    expect(result).toBeUndefined()
  })

  it('returns undefined when cache version is mismatched', async () => {
    await writeCache('com.example', 'lib', '1.0.0', sampleMetadata, dir)
    // Corrupt the _v field
    const filePath = join(dir, 'com.example', 'lib', '1.0.0.json')
    const raw = await readFile(filePath, 'utf8')
    const entry = JSON.parse(raw) as Record<string, unknown>
    entry._v = 99
    await writeFile(filePath, JSON.stringify(entry, null, 2), 'utf8')

    const result = await readCache('com.example', 'lib', '1.0.0', dir)
    expect(result).toBeUndefined()
  })

  it('write creates intermediate directories', async () => {
    // Use a deeply nested group that doesn't exist yet
    await writeCache('org.deeply.nested', 'artifact', '2.3.4', sampleMetadata, dir)
    const result = await readCache('org.deeply.nested', 'artifact', '2.3.4', dir)
    expect(result).toEqual(sampleMetadata)
  })

  it('written entry does not expose _v field in read result', async () => {
    await writeCache('com.example', 'lib', '1.0.0', sampleMetadata, dir)
    const result = await readCache('com.example', 'lib', '1.0.0', dir)
    expect(result).not.toHaveProperty('_v')
  })

  it('handles metadata with no optional fields', async () => {
    const minimal: NodeMetadata = { licenses: [] }
    await writeCache('com.example', 'minimal', '0.1', minimal, dir)
    const result = await readCache('com.example', 'minimal', '0.1', dir)
    expect(result).toEqual(minimal)
  })
})
