import { describe, expect, it } from 'vitest'
import { parsePomXml } from '../../src/enrichment/pom-cache.js'

describe('parsePomXml', () => {
  it('standard POM — description, url, scm url, single license', () => {
    const xml = `<project>
  <description>A useful library</description>
  <url>https://example.com</url>
  <scm><url>https://github.com/example/lib</url></scm>
  <licenses>
    <license>
      <name>Apache-2.0</name>
      <url>https://www.apache.org/licenses/LICENSE-2.0</url>
    </license>
  </licenses>
</project>`

    const result = parsePomXml(xml)

    expect(result.description).toBe('A useful library')
    expect(result.homepage).toBe('https://example.com')
    expect(result.repoUrl).toBe('https://github.com/example/lib')
    expect(result.licenses).toHaveLength(1)
    expect(result.licenses[0].name).toBe('Apache-2.0')
  })

  it('only scm url, no top-level url — repoUrl is scm url', () => {
    const xml = `<project>
  <scm><url>https://github.com/example/lib</url></scm>
</project>`

    const result = parsePomXml(xml)

    expect(result.repoUrl).toBe('https://github.com/example/lib')
  })

  it('no license block — licenses is empty array', () => {
    const xml = `<project>
  <description>No license lib</description>
  <url>https://example.com</url>
</project>`

    const result = parsePomXml(xml)

    expect(result.licenses).toEqual([])
  })

  it('minimal POM (empty project element) — no errors, all fields undefined/empty', () => {
    const xml = '<project></project>'

    const result = parsePomXml(xml)

    expect(result.description).toBeUndefined()
    expect(result.homepage).toBeUndefined()
    expect(result.repoUrl).toBeUndefined()
    expect(result.licenses).toEqual([])
  })

  it('dual-licensed POM — licenses has length 2 with both names', () => {
    const xml = `<project>
  <licenses>
    <license><name>Apache-2.0</name></license>
    <license><name>MIT</name></license>
  </licenses>
</project>`

    const result = parsePomXml(xml)

    expect(result.licenses).toHaveLength(2)
    expect(result.licenses[0].name).toBe('Apache-2.0')
    expect(result.licenses[1].name).toBe('MIT')
  })

  it('repoUrl fallback: top-level url used when no scm block', () => {
    const xml = `<project>
  <url>https://fallback.com</url>
</project>`

    const result = parsePomXml(xml)

    expect(result.repoUrl).toBe('https://fallback.com')
    expect(result.homepage).toBe('https://fallback.com')
  })
})
