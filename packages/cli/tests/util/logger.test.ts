import { afterEach, describe, expect, it, vi } from 'vitest'

describe('logger', () => {
  const originalNodeEnv = process.env.NODE_ENV
  const originalIsTTY = process.stdout.isTTY
  const originalBun = (globalThis as typeof globalThis & { Bun?: unknown }).Bun

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv
    Object.defineProperty(process.stdout, 'isTTY', {
      value: originalIsTTY,
      configurable: true,
    })
    if (originalBun === undefined) {
      delete (globalThis as typeof globalThis & { Bun?: unknown }).Bun
    } else {
      ;(globalThis as typeof globalThis & { Bun?: unknown }).Bun = originalBun
    }
    vi.resetModules()
    vi.restoreAllMocks()
  })

  it('does not emit cache-dir fallback noise during tests', async () => {
    process.env.NODE_ENV = 'test'
    const stderrWrite = vi.spyOn(process.stderr, 'write').mockReturnValue(true)

    await import('../../src/util/logger.js')

    expect(stderrWrite).not.toHaveBeenCalled()
  })

  it('does not start pino-pretty worker transport under Bun runtime', async () => {
    process.env.NODE_ENV = 'development'
    Object.defineProperty(process.stdout, 'isTTY', {
      value: true,
      configurable: true,
    })
    ;(globalThis as typeof globalThis & { Bun?: unknown }).Bun = {}

    const transport = vi.fn(() => 'transport-stream')
    const destination = vi.fn(() => 'destination-stream')
    const multistream = vi.fn(() => 'multi-stream')
    const pino = vi.fn(() => ({ level: 'info' }))

    vi.doMock('pino', () => ({
      destination,
      multistream,
      pino,
      transport,
    }))

    await import('../../src/util/logger.js')

    expect(transport).not.toHaveBeenCalled()
    expect(multistream).not.toHaveBeenCalled()
    expect(destination).toHaveBeenCalled()
  })
})
