import { type FastifyBaseLogger, type FastifyInstance, fastify } from 'fastify'
import { logger } from '../util/logger.js'

export const PORT_RANGE_START = 7777
export const PORT_RANGE_END = 7799

export function createServer(): FastifyInstance {
  return fastify({ loggerInstance: logger as unknown as FastifyBaseLogger })
}

export interface StartOpts {
  port: number
  // when true, bind exactly to `port` and fail otherwise.
  // when false (default), scan PORT_RANGE_START..PORT_RANGE_END if `port` is in that range.
  explicit?: boolean
}

export async function startServer(app: FastifyInstance, opts: StartOpts): Promise<number> {
  const { port, explicit = false } = opts

  if (explicit) {
    await app.listen({ port, host: '127.0.0.1' })
    return port
  }

  const start = Math.max(PORT_RANGE_START, port)
  for (let p = start; p <= PORT_RANGE_END; p++) {
    try {
      await app.listen({ port: p, host: '127.0.0.1' })
      return p
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code
      if (code === 'EADDRINUSE') {
        logger.debug({ port: p }, 'port in use, trying next')
        continue
      }
      throw err
    }
  }
  throw new Error(
    `No free port in range ${PORT_RANGE_START}-${PORT_RANGE_END}. Free a port or pass --port <n>.`
  )
}

export function attachShutdown(app: FastifyInstance): void {
  const close = async (signal: string): Promise<void> => {
    logger.info({ signal }, 'shutting down')
    try {
      await app.close()
    } catch (err) {
      logger.error({ err }, 'error during shutdown')
    }
    process.exit(0)
  }
  process.once('SIGINT', () => void close('SIGINT'))
  process.once('SIGTERM', () => void close('SIGTERM'))
}
