import type { FastifyInstance } from 'fastify'
import { describe, expect, it, vi } from 'vitest'
import { PORT_RANGE_END, PORT_RANGE_START, startServer } from '../../src/server/server.js'

describe('startServer', () => {
  function makeApp(impl: (opts: { port: number; host: string }) => Promise<void>): FastifyInstance {
    return {
      listen: vi.fn(impl),
    } as unknown as FastifyInstance
  }

  it('binds to the preferred port when free', async () => {
    const app = makeApp(async () => {})
    const port = await startServer(app, { port: PORT_RANGE_START })
    expect(port).toBe(PORT_RANGE_START)
    expect(app.listen).toHaveBeenCalledWith({ port: PORT_RANGE_START, host: '127.0.0.1' })
  })

  it('auto-increments past EADDRINUSE within range', async () => {
    const app = makeApp(async ({ port }) => {
      if (port === PORT_RANGE_START) {
        const err = new Error('in use') as NodeJS.ErrnoException
        err.code = 'EADDRINUSE'
        throw err
      }
    })

    const port = await startServer(app, { port: PORT_RANGE_START })
    expect(port).toBe(PORT_RANGE_START + 1)
    expect(app.listen).toHaveBeenNthCalledWith(1, { port: PORT_RANGE_START, host: '127.0.0.1' })
    expect(app.listen).toHaveBeenNthCalledWith(2, {
      port: PORT_RANGE_START + 1,
      host: '127.0.0.1',
    })
  })

  it('binds to an explicit port outside the auto-discover range', async () => {
    const explicitPort = 19_777
    const app = makeApp(async () => {})
    const port = await startServer(app, { port: explicitPort, explicit: true })
    expect(port).toBe(explicitPort)
    expect(app.listen).toHaveBeenCalledWith({ port: explicitPort, host: '127.0.0.1' })
  })

  it('explicit mode does NOT scan the range — second listener fails', async () => {
    const explicitPort = 19_778
    const app = makeApp(async () => {
      const err = new Error('in use') as NodeJS.ErrnoException
      err.code = 'EADDRINUSE'
      throw err
    })

    await expect(startServer(app, { port: explicitPort, explicit: true })).rejects.toThrow()
    expect(app.listen).toHaveBeenCalledTimes(1)
  })

  it('throws a clear error when no port is free in the discovery range', async () => {
    const app = makeApp(async () => {
      const err = new Error('in use') as NodeJS.ErrnoException
      err.code = 'EADDRINUSE'
      throw err
    })

    await expect(startServer(app, { port: PORT_RANGE_START })).rejects.toThrow(
      /No free port in range/
    )
    expect(app.listen).toHaveBeenCalledTimes(PORT_RANGE_END - PORT_RANGE_START + 1)
  })
})
