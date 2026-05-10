import { afterEach, describe, expect, it, vi } from 'vitest'

describe('logger', () => {
  const originalNodeEnv = process.env.NODE_ENV

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv
    vi.resetModules()
    vi.restoreAllMocks()
  })

  it('does not emit cache-dir fallback noise during tests', async () => {
    process.env.NODE_ENV = 'test'
    const stderrWrite = vi.spyOn(process.stderr, 'write').mockReturnValue(true)

    await import('../../src/util/logger.js')

    expect(stderrWrite).not.toHaveBeenCalled()
  })
})
