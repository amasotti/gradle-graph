import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { type CliFlags, loadConfigFile, mergeConfig } from '../src/config.js'

describe('loadConfigFile', () => {
  let dir: string
  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'gg-config-'))
  })
  afterEach(async () => {
    await rm(dir, { recursive: true, force: true })
  })

  it('returns undefined when no config file exists', async () => {
    expect(await loadConfigFile(dir)).toBeUndefined()
  })

  it('loads a JSON config', async () => {
    await writeFile(
      join(dir, '.gradle-graph.json'),
      JSON.stringify({ configurations: ['testRuntimeClasspath'], adapter: 'text' })
    )
    const cfg = await loadConfigFile(dir)
    expect(cfg).toEqual({ configurations: ['testRuntimeClasspath'], adapter: 'text' })
  })

  it('loads a YAML config', async () => {
    await writeFile(
      join(dir, '.gradle-graph.yml'),
      'configurations:\n  - runtimeClasspath\nenrichment:\n  skipGroups:\n    - com.foo\n'
    )
    const cfg = await loadConfigFile(dir)
    expect(cfg?.configurations).toEqual(['runtimeClasspath'])
    expect(cfg?.enrichment?.skipGroups).toEqual(['com.foo'])
  })

  it('prefers .json over .yml when both exist', async () => {
    await writeFile(join(dir, '.gradle-graph.json'), JSON.stringify({ adapter: 'text' }))
    await writeFile(join(dir, '.gradle-graph.yml'), 'adapter: init-script\n')
    const cfg = await loadConfigFile(dir)
    expect(cfg?.adapter).toBe('text')
  })

  it('throws "Failed to parse" on malformed JSON', async () => {
    await writeFile(join(dir, '.gradle-graph.json'), '{ not json')
    await expect(loadConfigFile(dir)).rejects.toThrow(/Failed to parse/)
  })

  it('throws "Failed to parse" on malformed YAML', async () => {
    await writeFile(join(dir, '.gradle-graph.yml'), '[unterminated\n  : value')
    await expect(loadConfigFile(dir)).rejects.toThrow(/Failed to parse/)
  })
})

describe('mergeConfig', () => {
  const baseFlags: CliFlags = { path: '/p', open: true, cache: true }

  it('uses defaults when neither file nor flags set', () => {
    const opts = mergeConfig(undefined, baseFlags)
    expect(opts.configurations).toEqual(['runtimeClasspath'])
    expect(opts.modules).toEqual([])
    expect(opts.port).toBe(7777)
    expect(opts.adapter).toBe('text')
    expect(opts.open).toBe(true)
    expect(opts.noCache).toBe(false)
    expect(opts.offline).toBe(false)
    expect(opts.json).toBe(false)
    expect(opts.explicitPort).toBe(false)
  })

  it('explicitPort flag propagates', () => {
    const opts = mergeConfig(undefined, { ...baseFlags, port: 8080, explicitPort: true })
    expect(opts.port).toBe(8080)
    expect(opts.explicitPort).toBe(true)
  })

  it('uses file values when flags absent', () => {
    const opts = mergeConfig(
      {
        configurations: ['testRuntimeClasspath'],
        adapter: 'text',
        enrichment: { skipGroups: ['com.x'] },
      },
      baseFlags
    )
    expect(opts.configurations).toEqual(['testRuntimeClasspath'])
    expect(opts.skipGroups).toEqual(['com.x'])
  })

  it('CLI flags override file values', () => {
    const opts = mergeConfig(
      { configurations: ['testRuntimeClasspath'] },
      { ...baseFlags, config: ['runtimeClasspath'] }
    )
    expect(opts.configurations).toEqual(['runtimeClasspath'])
  })

  it('--no-open and --no-cache propagate', () => {
    const opts = mergeConfig(undefined, { ...baseFlags, open: false, cache: false })
    expect(opts.open).toBe(false)
    expect(opts.noCache).toBe(true)
  })

  it('parses gradle-args into array', () => {
    const opts = mergeConfig(undefined, { ...baseFlags, gradleArgs: '--stacktrace --info' })
    expect(opts.gradleArgs).toEqual(['--stacktrace', '--info'])
  })

  it('json mode flag', () => {
    const opts = mergeConfig(undefined, { ...baseFlags, json: true })
    expect(opts.json).toBe(true)
  })
})
