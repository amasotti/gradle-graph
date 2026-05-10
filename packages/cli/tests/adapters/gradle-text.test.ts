import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { parseGradleOutput } from '../../src/adapters/gradle-text.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const fixture = (name: string) => readFileSync(join(__dirname, '../fixtures', name), 'utf8')

// ── simple ────────────────────────────────────────────────────────────────────

describe('simple fixture', () => {
  const result = parseGradleOutput(fixture('simple.txt'), 'runtimeClasspath')

  it('produces 6 nodes', () => {
    expect(result.nodes).toHaveLength(6)
  })

  it('produces 5 edges', () => {
    expect(result.edges).toHaveLength(5)
  })

  it('produces 0 warnings', () => {
    expect(result.warnings).toHaveLength(0)
  })

  it('all nodes carry runtimeClasspath configuration', () => {
    for (const node of result.nodes) {
      expect(node.configurations).toContain('runtimeClasspath')
    }
  })

  it('spring-core node exists with correct fields', () => {
    const node = result.nodes.find((n) => n.artifact === 'spring-core')
    expect(node).toBeDefined()
    expect(node?.selectedVersion).toBe('6.1.2')
    expect(node?.hasVersionConflict).toBe(false)
  })

  it('edge from spring-boot-starter-web to spring-web exists', () => {
    expect(result.edges).toContainEqual(
      expect.objectContaining({
        source: 'org.springframework.boot:spring-boot-starter-web:3.2.0',
        target: 'org.springframework:spring-web:6.1.2',
        configuration: 'runtimeClasspath',
      })
    )
  })

  it('edge from spring-webmvc to spring-core exists (via star)', () => {
    expect(result.edges).toContainEqual(
      expect.objectContaining({
        source: 'org.springframework:spring-webmvc:6.1.2',
        target: 'org.springframework:spring-core:6.1.2',
        configuration: 'runtimeClasspath',
      })
    )
  })
})

// ── version-conflict ──────────────────────────────────────────────────────────

describe('version-conflict fixture', () => {
  const result = parseGradleOutput(fixture('version-conflict.txt'), 'runtimeClasspath')

  it('produces 3 nodes', () => {
    expect(result.nodes).toHaveLength(3)
  })

  it('produces 2 edges', () => {
    expect(result.edges).toHaveLength(2)
  })

  it('spring-core node has hasVersionConflict: true', () => {
    const node = result.nodes.find((n) => n.artifact === 'spring-core')
    expect(node?.hasVersionConflict).toBe(true)
  })

  it('spring-core node has requestedVersion 6.0.5', () => {
    const node = result.nodes.find((n) => n.artifact === 'spring-core')
    expect(node?.requestedVersion).toBe('6.0.5')
  })

  it('spring-core node has selectedVersion 6.1.2', () => {
    const node = result.nodes.find((n) => n.artifact === 'spring-core')
    expect(node?.selectedVersion).toBe('6.1.2')
  })

  it('produces 0 warnings', () => {
    expect(result.warnings).toHaveLength(0)
  })
})

// ── bom ───────────────────────────────────────────────────────────────────────

describe('bom fixture', () => {
  const result = parseGradleOutput(fixture('bom.txt'), 'runtimeClasspath')

  it('produces 2 nodes', () => {
    expect(result.nodes).toHaveLength(2)
  })

  it('produces 0 edges', () => {
    expect(result.edges).toHaveLength(0)
  })

  it('spring-core node has no requestedVersion', () => {
    const node = result.nodes.find((n) => n.artifact === 'spring-core')
    expect(node).toBeDefined()
    expect(node?.requestedVersion).toBeUndefined()
  })

  it('spring-core node has selectedVersion 6.1.2', () => {
    const node = result.nodes.find((n) => n.artifact === 'spring-core')
    expect(node?.selectedVersion).toBe('6.1.2')
  })

  it('produces 0 warnings', () => {
    expect(result.warnings).toHaveLength(0)
  })
})

// ── star-omitted ──────────────────────────────────────────────────────────────

describe('star-omitted fixture', () => {
  const result = parseGradleOutput(fixture('star-omitted.txt'), 'runtimeClasspath')

  it('produces 4 nodes', () => {
    expect(result.nodes).toHaveLength(4)
  })

  it('produces 3 edges', () => {
    expect(result.edges).toHaveLength(3)
  })

  it('failureaccess appears exactly once as a node', () => {
    const nodes = result.nodes.filter((n) => n.artifact === 'failureaccess')
    expect(nodes).toHaveLength(1)
  })

  it('edge from guava-parent to failureaccess exists', () => {
    expect(result.edges).toContainEqual(
      expect.objectContaining({
        source: 'com.google.guava:guava-parent:32.1.3-jre',
        target: 'com.google.guava:failureaccess:1.0.1',
        configuration: 'runtimeClasspath',
      })
    )
  })

  it('edge from guava to failureaccess exists', () => {
    expect(result.edges).toContainEqual(
      expect.objectContaining({
        source: 'com.google.guava:guava:32.1.3-jre',
        target: 'com.google.guava:failureaccess:1.0.1',
        configuration: 'runtimeClasspath',
      })
    )
  })
})

// ── constraint ────────────────────────────────────────────────────────────────

describe('constraint fixture', () => {
  const result = parseGradleOutput(fixture('constraint.txt'), 'runtimeClasspath')

  it('produces 2 nodes', () => {
    expect(result.nodes).toHaveLength(2)
  })

  it('produces 1 edge', () => {
    expect(result.edges).toHaveLength(1)
  })

  it('(c) line does not produce an extra node — spring-core appears once', () => {
    const nodes = result.nodes.filter((n) => n.artifact === 'spring-core')
    expect(nodes).toHaveLength(1)
  })

  it('spring-boot-starter node is present', () => {
    const node = result.nodes.find((n) => n.artifact === 'spring-boot-starter')
    expect(node).toBeDefined()
  })

  it('spring-core node comes from the non-constraint line', () => {
    const node = result.nodes.find((n) => n.artifact === 'spring-core')
    expect(node?.selectedVersion).toBe('6.1.2')
  })

  it('no edge has a source from (c) line', () => {
    // The (c) line is at depth 1 (direct dep position), so it must not become a parent
    const starters = result.edges.filter(
      (e) => e.source === 'org.springframework:spring-core:6.1.2' && e.target !== undefined
    )
    // spring-core from (c) must not be a source (it was skipped as (c))
    // spring-core from the non-constraint line (child of starter) can't be a source here either
    expect(starters).toHaveLength(0)
  })

  it('produces 0 warnings', () => {
    expect(result.warnings).toHaveLength(0)
  })
})

// ── multi-config ──────────────────────────────────────────────────────────────

describe('multi-config fixture', () => {
  const result = parseGradleOutput(fixture('multi-config.txt'), 'runtimeClasspath')

  it('produces 5 nodes', () => {
    expect(result.nodes).toHaveLength(5)
  })

  it('produces 2 edges', () => {
    expect(result.edges).toHaveLength(2)
  })

  it('guava node has both configurations', () => {
    const node = result.nodes.find((n) => n.artifact === 'guava')
    expect(node).toBeDefined()
    expect(node?.configurations).toContain('runtimeClasspath')
    expect(node?.configurations).toContain('testRuntimeClasspath')
  })

  it('guava node is not duplicated', () => {
    const nodes = result.nodes.filter((n) => n.artifact === 'guava')
    expect(nodes).toHaveLength(1)
  })

  it('slf4j-api node has both configurations', () => {
    const node = result.nodes.find((n) => n.artifact === 'slf4j-api')
    expect(node).toBeDefined()
    expect(node?.configurations).toContain('runtimeClasspath')
    expect(node?.configurations).toContain('testRuntimeClasspath')
  })

  it('junit-jupiter node has only testRuntimeClasspath', () => {
    const node = result.nodes.find((n) => n.artifact === 'junit-jupiter')
    expect(node).toBeDefined()
    expect(node?.configurations).toEqual(['testRuntimeClasspath'])
  })
})

// ── not-resolved ──────────────────────────────────────────────────────────────

describe('not-resolved fixture', () => {
  const result = parseGradleOutput(fixture('not-resolved.txt'), 'runtimeClasspath')

  it('produces 1 node', () => {
    expect(result.nodes).toHaveLength(1)
  })

  it('produces 0 edges', () => {
    expect(result.edges).toHaveLength(0)
  })

  it('optional-dep node is absent (skipped due to (n))', () => {
    const node = result.nodes.find((n) => n.artifact === 'optional-dep')
    expect(node).toBeUndefined()
  })

  it('spring-core node is present', () => {
    const node = result.nodes.find((n) => n.artifact === 'spring-core')
    expect(node).toBeDefined()
  })

  it('produces 0 warnings', () => {
    expect(result.warnings).toHaveLength(0)
  })
})

// ── project-dependency ───────────────────────────────────────────────────────

describe('project-dependency fixture', () => {
  const result = parseGradleOutput(fixture('project-dependency.txt'), 'runtimeClasspath')

  it('produces canonical 3-segment node ids for project dependencies', () => {
    const projectNodes = result.nodes.filter((n) => n.isModule)
    expect(projectNodes).toHaveLength(2)
    for (const node of projectNodes) {
      expect(node.id.split(':')).toHaveLength(3)
    }
  })

  it('normalizes top-level project dependency path into artifact name', () => {
    expect(result.nodes).toContainEqual(
      expect.objectContaining({
        id: 'project:app:project',
        group: 'project',
        artifact: 'app',
        selectedVersion: 'project',
        isModule: true,
      })
    )
  })

  it('normalizes nested project dependency path without extra id separators', () => {
    expect(result.nodes).toContainEqual(
      expect.objectContaining({
        id: 'project:libs/util:project',
        group: 'project',
        artifact: 'libs/util',
        selectedVersion: 'project',
        isModule: true,
      })
    )
  })

  it('creates edges from project dependency nodes to external dependencies', () => {
    expect(result.edges).toContainEqual(
      expect.objectContaining({
        source: 'project:app:project',
        target: 'org.springframework:spring-core:6.1.2',
        configuration: 'runtimeClasspath',
      })
    )
  })
})
