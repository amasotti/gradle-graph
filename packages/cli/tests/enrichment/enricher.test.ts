import type { GraphNode, NodeMetadata } from '@gradle-graph/shared'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../src/enrichment/cache.js', () => ({
  readCache: vi.fn(),
  writeCache: vi.fn().mockResolvedValue(undefined),
}))
vi.mock('../../src/enrichment/cache-latest.js', () => ({
  readLatestCache: vi.fn().mockResolvedValue(undefined),
  writeLatestCache: vi.fn().mockResolvedValue(undefined),
}))
vi.mock('../../src/enrichment/pom-cache.js', () => ({
  readLocalPom: vi.fn(),
  parsePomXml: vi.fn(),
}))
vi.mock('../../src/enrichment/deps-dev.js', () => ({
  fetchDepsDev: vi.fn(),
  fetchLatestVersion: vi.fn().mockResolvedValue(undefined),
}))

import { readCache, writeCache } from '../../src/enrichment/cache.js'
import { fetchDepsDev, fetchLatestVersion } from '../../src/enrichment/deps-dev.js'
import { enrichNodes } from '../../src/enrichment/enricher.js'
import { parsePomXml, readLocalPom } from '../../src/enrichment/pom-cache.js'

const readCacheMock = vi.mocked(readCache)
const writeCacheMock = vi.mocked(writeCache)
const readLocalPomMock = vi.mocked(readLocalPom)
const fetchDepsDevMock = vi.mocked(fetchDepsDev)
const _fetchLatestVersionMock = vi.mocked(fetchLatestVersion)
const parsePomXmlMock = vi.mocked(parsePomXml)

function makeNode(overrides: Partial<GraphNode> = {}): GraphNode {
  return {
    id: 'com.example:lib:1.0',
    group: 'com.example',
    artifact: 'lib',
    selectedVersion: '1.0',
    hasVersionConflict: false,
    isModule: false,
    modules: [],
    configurations: ['runtimeClasspath'],
    depth: 1,
    metadata: { status: 'pending' },
    ...overrides,
  }
}

const sampleMetadata: NodeMetadata = {
  description: 'Test lib',
  licenses: [{ name: 'Apache-2.0', spdxId: 'Apache-2.0' }],
}

describe('enrichNodes', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    writeCacheMock.mockResolvedValue(undefined)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('cache hit → metadata set from cache, localPom not called', async () => {
    readCacheMock.mockResolvedValue(sampleMetadata)
    const node = makeNode()

    await enrichNodes([node])

    expect(node.metadata).toEqual(sampleMetadata)
    expect(readLocalPomMock).not.toHaveBeenCalled()
    expect(fetchDepsDevMock).not.toHaveBeenCalled()
  })

  it('cache miss + localPom hit → metadata set from pom, cache written', async () => {
    readCacheMock.mockResolvedValue(undefined)
    readLocalPomMock.mockResolvedValue(sampleMetadata)
    const node = makeNode()

    await enrichNodes([node])

    expect(node.metadata).toEqual(sampleMetadata)
    expect(writeCacheMock).toHaveBeenCalledWith('com.example', 'lib', '1.0', sampleMetadata)
    expect(fetchDepsDevMock).not.toHaveBeenCalled()
  })

  it('cache miss + pom miss + depsDev hit → metadata set from depsDev, cache written', async () => {
    readCacheMock.mockResolvedValue(undefined)
    readLocalPomMock.mockResolvedValue(undefined)
    fetchDepsDevMock.mockResolvedValue(sampleMetadata)
    const node = makeNode()

    await enrichNodes([node])

    expect(node.metadata).toEqual(sampleMetadata)
    expect(writeCacheMock).toHaveBeenCalledWith('com.example', 'lib', '1.0', sampleMetadata)
  })

  it('step 4: uses Maven Central POM when cache, local POM, and deps.dev all miss', async () => {
    readCacheMock.mockResolvedValue(undefined)
    readLocalPomMock.mockResolvedValue(undefined)
    fetchDepsDevMock.mockResolvedValue(undefined)

    const pomXml = `<project>
    <description>Central lib</description>
    <url>https://example.com</url>
    <licenses><license><name>Apache-2.0</name></license></licenses>
  </project>`

    const mavenMetadata: NodeMetadata = {
      description: 'Central lib',
      homepage: 'https://example.com',
      licenses: [{ name: 'Apache-2.0' }],
    }
    parsePomXmlMock.mockReturnValue(mavenMetadata)

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        text: vi.fn().mockResolvedValue(pomXml),
      })
    )

    const node = makeNode()
    await enrichNodes([node])

    expect(node.metadata).toMatchObject({ description: 'Central lib' })
    expect(writeCacheMock).toHaveBeenCalledOnce()
  })

  it('all miss → metadata set to unavailable', async () => {
    readCacheMock.mockResolvedValue(undefined)
    readLocalPomMock.mockResolvedValue(undefined)
    fetchDepsDevMock.mockResolvedValue(undefined)
    // fetchMavenCentralPom uses fetch global — mock it to return a non-ok response
    global.fetch = vi.fn().mockResolvedValue({ ok: false, status: 404 }) as typeof fetch
    const node = makeNode()

    await enrichNodes([node])

    expect(node.metadata).toEqual({ status: 'unavailable' })
  })

  it('offline: true → depsDev not called, falls to unavailable after local sources', async () => {
    readCacheMock.mockResolvedValue(undefined)
    readLocalPomMock.mockResolvedValue(undefined)
    const node = makeNode()

    await enrichNodes([node], { offline: true })

    expect(fetchDepsDevMock).not.toHaveBeenCalled()
    expect(node.metadata).toEqual({ status: 'unavailable' })
  })

  it('skipGroups → nodes in that group keep metadata pending (untouched)', async () => {
    const node = makeNode({ group: 'com.internal' })

    await enrichNodes([node], { skipGroups: ['com.internal'] })

    expect(node.metadata).toEqual({ status: 'pending' })
    expect(readCacheMock).not.toHaveBeenCalled()
  })

  it('isModule: true → node skipped entirely, metadata untouched', async () => {
    const node = makeNode({ isModule: true })

    await enrichNodes([node])

    expect(node.metadata).toEqual({ status: 'pending' })
    expect(readCacheMock).not.toHaveBeenCalled()
  })

  it('noCache: true → readCache not called, falls through to localPom', async () => {
    readLocalPomMock.mockResolvedValue(sampleMetadata)
    const node = makeNode()

    await enrichNodes([node], { noCache: true })

    expect(readCacheMock).not.toHaveBeenCalled()
    expect(node.metadata).toEqual(sampleMetadata)
  })

  it('processes multiple nodes concurrently', async () => {
    readCacheMock.mockResolvedValue(sampleMetadata)
    const nodes = [
      makeNode({ id: 'com.a:x:1.0', group: 'com.a', artifact: 'x' }),
      makeNode({ id: 'com.b:y:2.0', group: 'com.b', artifact: 'y' }),
      makeNode({ id: 'com.c:z:3.0', group: 'com.c', artifact: 'z' }),
    ]

    await enrichNodes(nodes)

    for (const node of nodes) {
      expect(node.metadata).toEqual(sampleMetadata)
    }
  })
})
