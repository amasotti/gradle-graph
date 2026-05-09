import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtemp, writeFile, chmod } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { detectGradleProject } from '../../src/util/gradle-detect.js'

describe('detectGradleProject', () => {
  let dir: string

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'gradle-detect-'))
  })

  afterEach(async () => {
    const { rm } = await import('node:fs/promises')
    await rm(dir, { recursive: true, force: true })
  })

  it('throws when gradlew is missing', async () => {
    await expect(detectGradleProject(dir)).rejects.toThrow('No executable gradlew')
  })

  it('throws when gradlew is not executable', async () => {
    await writeFile(join(dir, 'gradlew'), '#!/bin/sh')
    await chmod(join(dir, 'gradlew'), 0o644) // not executable
    await expect(detectGradleProject(dir)).rejects.toThrow('No executable gradlew')
  })

  it('reads project name from settings.gradle.kts', async () => {
    await writeFile(join(dir, 'gradlew'), '#!/bin/sh')
    await chmod(join(dir, 'gradlew'), 0o755)
    await writeFile(join(dir, 'settings.gradle.kts'), 'rootProject.name = "my-app"')
    const result = await detectGradleProject(dir)
    expect(result.projectName).toBe('my-app')
  })

  it('reads project name from settings.gradle when .kts absent', async () => {
    await writeFile(join(dir, 'gradlew'), '#!/bin/sh')
    await chmod(join(dir, 'gradlew'), 0o755)
    await writeFile(join(dir, 'settings.gradle'), "rootProject.name = 'fallback-app'")
    const result = await detectGradleProject(dir)
    expect(result.projectName).toBe('fallback-app')
  })

  it('falls back to directory name when no settings file', async () => {
    await writeFile(join(dir, 'gradlew'), '#!/bin/sh')
    await chmod(join(dir, 'gradlew'), 0o755)
    const result = await detectGradleProject(dir)
    const { basename } = await import('node:path')
    expect(result.projectName).toBe(basename(dir))
  })

  it('returns gradlewPath as absolute path', async () => {
    await writeFile(join(dir, 'gradlew'), '#!/bin/sh')
    await chmod(join(dir, 'gradlew'), 0o755)
    const result = await detectGradleProject(dir)
    expect(result.gradlewPath).toBe(join(dir, 'gradlew'))
  })

  it('parses single-argument include() from settings.gradle.kts', async () => {
    await writeFile(join(dir, 'gradlew'), '#!/bin/sh')
    await chmod(join(dir, 'gradlew'), 0o755)
    const settings = `
rootProject.name = "multi"
include(":app")
include(":core")
include(":data")
`
    await writeFile(join(dir, 'settings.gradle.kts'), settings)
    const result = await detectGradleProject(dir)
    expect(result.modules).toEqual([':app', ':core', ':data'])
  })

  it('parses multi-argument include() from settings.gradle.kts', async () => {
    await writeFile(join(dir, 'gradlew'), '#!/bin/sh')
    await chmod(join(dir, 'gradlew'), 0o755)
    const settings = `
rootProject.name = "multi"
include(":app", ":core", ":data")
`
    await writeFile(join(dir, 'settings.gradle.kts'), settings)
    const result = await detectGradleProject(dir)
    expect(result.modules).toEqual([':app', ':core', ':data'])
  })

  it('parses multi-line include() from settings.gradle.kts', async () => {
    await writeFile(join(dir, 'gradlew'), '#!/bin/sh')
    await chmod(join(dir, 'gradlew'), 0o755)
    const settings = `
rootProject.name = "multi"
include(
    ":app",
    ":core",
    ":data"
)
`
    await writeFile(join(dir, 'settings.gradle.kts'), settings)
    const result = await detectGradleProject(dir)
    expect(result.modules).toEqual([':app', ':core', ':data'])
  })

  it('returns empty modules array for single-module project', async () => {
    await writeFile(join(dir, 'gradlew'), '#!/bin/sh')
    await chmod(join(dir, 'gradlew'), 0o755)
    await writeFile(join(dir, 'settings.gradle.kts'), 'rootProject.name = "single"')
    const result = await detectGradleProject(dir)
    expect(result.modules).toEqual([])
  })
})
