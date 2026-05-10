import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseDependencyInsightOutput } from '../../src/adapters/gradle-insight.js'

describe('parseDependencyInsightOutput', () => {
  it('parses selection reasons and dependency paths from dependencyInsight output', () => {
    const fixture = readFileSync(
      join(import.meta.dirname, '..', 'fixtures', 'dependency-insight-conflict.txt'),
      'utf8'
    )

    const report = parseDependencyInsightOutput(fixture, {
      dependency: 'commons-codec:commons-codec',
      configuration: 'scm',
      module: 'app',
    })

    expect(report.summary).toBe('commons-codec:commons-codec:1.7')
    expect(report.selectionReasons).toEqual([
      'By conflict resolution: between versions 1.7 and 1.6',
    ])
    expect(report.paths).toEqual([
      { nodes: ['commons-codec:commons-codec:1.7', 'scm'] },
      {
        nodes: [
          'commons-codec:commons-codec:1.6 -> 1.7',
          'org.apache.httpcomponents:httpclient:4.3.6',
          'org.eclipse.jgit:org.eclipse.jgit:4.9.2.201712150930-r',
          'scm',
        ],
      },
    ])
  })

  it('ignores Gradle daemon preamble text before the insight report', () => {
    const output = String.raw`To honour the JVM settings for this build a single-use Daemon process will be forked.

https://docs.gradle.org/9.4.1/userguide/gradle_daemon.html#sec:disabling_the_daemon

commons-codec:commons-codec:1.7
\--- scm
`

    const report = parseDependencyInsightOutput(output, {
      dependency: 'commons-codec:commons-codec',
      configuration: 'scm',
      module: 'app',
    })

    expect(report.summary).toBe('commons-codec:commons-codec:1.7')
    expect(report.paths).toEqual([{ nodes: ['commons-codec:commons-codec:1.7', 'scm'] }])
  })
})
